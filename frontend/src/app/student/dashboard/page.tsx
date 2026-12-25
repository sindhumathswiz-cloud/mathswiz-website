import { SignedOut } from '../_components/screen';
import React, { Suspense } from 'react';
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import StudentDashboardClient from "./StudentDashboardClient";
import { unstable_noStore as noStore } from "next/cache";
import { isPremiumSubscription } from '@/lib/subscription';
import { withRevisionLinks } from '@/lib/student-revision';
import { sweepStaleMastery } from '@/lib/mastery';
import { mistakesFromCards, isDueForReview, type SpacedRepetitionCardLite } from '@/lib/mistake-queue';
import { buildStanding } from '@/lib/student-standing';

export default async function StudentDashboard() {
    noStore(); // CRITICAL: Disables all static caching for this route.

    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id;
    const role = (session?.user as any)?.role;
    const email = session?.user?.email;

    const isSuperAdmin = email === process.env.SUPER_ADMIN_EMAIL || email === "superadmin@mathswiz.com";
    const isMasterAdmin = email === process.env.MASTER_ADMIN_EMAIL || email === "teacher@mathswiz.com";

    if (role === 'ADMIN' || isSuperAdmin) {
        const { redirect } = await import('next/navigation');
        redirect('/admin/dashboard');
    } else if (role === 'TEACHER' || isMasterAdmin) {
        const { redirect } = await import('next/navigation');
        redirect('/teacher/dashboard');
    }

    if (!userId) {
        return <SignedOut />;
    }

    try {
        // 1. Get Student Class
        const user = await (prisma as any).user.findUnique({
            where: { id: userId },
            select: { class: true, subscription: true }
        });
        const studentClass = user?.class;
        const isPremium = isPremiumSubscription(user?.subscription);

        // 2. Fetch Enrollments. liveClasses (with meeting URLs) is only ever
        // rendered behind the Premium-gated Live Classes tab -- omit it for
        // free students instead of shipping join links they can't use.
        const enrollments = await (prisma as any).batchEnrollment.findMany({
            where: { studentId: userId },
            include: {
                batch: {
                    include: {
                        teacher: true,
                        ...(isPremium ? { liveClasses: {
                            where: { startTime: { gte: new Date() } },
                            orderBy: { startTime: 'asc' },
                            take: 5
                        } } : {})
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        }).catch(() => []);

        // 3. Fetch Payments
        const payments = await (prisma as any).paymentRecord.findMany({
            where: { enrollment: { studentId: userId } },
            include: { enrollment: { include: { batch: true } } },
            orderBy: { dueDate: 'asc' }
        }).catch(() => []);

        // 4. Fetch Materials (Filtered by Class). Only ever rendered behind
        // the Premium-gated Materials tab -- skip the fetch for free
        // students rather than shipping the full library in page props.
        const materials = isPremium ? await (prisma as any).material.findMany({
            where: {
                OR: [
                    { class: studentClass },
                    { isFree: true } // Allow free materials to potentially bypass class if needed, or stick strictly to class
                ]
            },
            orderBy: { createdAt: 'desc' }
        }).catch(() => []) : [];

        // 5. Fetch Test Assignments (Filtered by Class). The overview tiles
        // need an accurate count regardless of tier, but the full test/
        // question content only ever renders behind the Premium-gated Tests
        // tab -- fetch IDs only for free students so the count stays right
        // without shipping question content they can't access.
        const tests = isPremium ? await (prisma as any).testAssignment.findMany({
            where: {
                AND: [
                    {
                        OR: [
                            { studentId: userId },
                            { batch: { enrollments: { some: { studentId: userId, status: 'APPROVED' } } } }
                        ]
                    },
                    {
                        test: { class: studentClass }
                    }
                ]
            },
            include: {
                test: {
                    include: { attempts: { where: { userId: userId, status: 'SUBMITTED' } } }
                }
            },
            orderBy: { createdAt: 'desc' }
        }).catch(() => []) : await (prisma as any).testAssignment.findMany({
            where: {
                AND: [
                    {
                        OR: [
                            { studentId: userId },
                            { batch: { enrollments: { some: { studentId: userId, status: 'APPROVED' } } } }
                        ]
                    },
                    { test: { class: studentClass } }
                ]
            },
            select: { id: true },
        }).catch(() => []);

        const pastAttempts = isPremium ? await (prisma as any).testAttempt.findMany({
            where: { userId: userId, status: 'SUBMITTED' },
            include: { test: true },
            orderBy: { endTime: 'desc' }
        }).catch(() => []) : await (prisma as any).testAttempt.findMany({
            where: { userId: userId, status: 'SUBMITTED' },
            select: { id: true },
        }).catch(() => []);

        const goal = isPremium ? await (prisma as any).studentGoal.findUnique({
            where: { userId }
        }).catch(() => null) : null;

        // "Where you stand" (Premium, like practice): the same mastery, weekly and due-mistake data that
        // /api/student/mastery and /api/student/practice/mistakes use, so the card agrees with the practice screen.
        const standing = isPremium ? await (async () => {
            await sweepStaleMastery(prisma, [userId]);
            const [topics, weekEvents, cards] = await Promise.all([
                prisma.studentProgress.findMany({ where: { userId }, select: { topic: true, masteryScore: true } }),
                prisma.masteryEvent.findMany({ where: { userId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }, select: { isCorrect: true } }),
                prisma.spacedRepetitionCard.findMany({ where: { userId, questionId: { not: null } }, select: { questionId: true, lapses: true, lastReviewedAt: true, createdAt: true, dueAt: true } }),
            ]);
            const due = mistakesFromCards(cards as SpacedRepetitionCardLite[]).filter((e) => isDueForReview(e)).length;
            return buildStanding(topics, weekEvents, due);
        })().catch(() => null) : null;

        // Fetch Notices for enrolled batches
        const batchIds = enrollments.map((e: any) => e.batchId);
        const notices = await (prisma as any).notice.findMany({
            where: { batchId: { in: batchIds } },
            include: { teacher: { select: { firstName: true, lastName: true } } },
            orderBy: { createdAt: 'desc' },
            take: 10
        }).catch(() => []);

        // Calculate Summary
        const totalAmount = payments.reduce((sum: number, p: any) => sum + p.amount, 0);
        const totalPaid = payments
            .filter((p: any) => p.status === 'PAID')
            .reduce((sum: number, p: any) => sum + p.amount, 0);
        const totalOutstanding = payments
            .filter((p: any) => p.status !== 'PAID')
            .reduce((sum: number, p: any) => sum + p.amount, 0);
        
        const overdueAmount = payments
            .filter((p: any) => p.status !== 'PAID' && p.status !== 'PENDING_VERIFICATION' && p.dueDate && new Date(p.dueDate) < new Date())
            .reduce((sum: number, p: any) => sum + p.amount, 0);

        return (
            <Suspense>
                <StudentDashboardClient
                    initialEnrollments={enrollments}
                    initialPayments={payments}
                    initialSummary={{ totalAmount, totalPaid, totalOutstanding, overdueAmount }}
                    initialMaterials={materials}
                    initialTests={isPremium ? await withRevisionLinks(tests) : tests}
                    initialAttempts={pastAttempts}
                    initialGoal={goal}
                    initialNotices={notices}
                    standing={standing}
                    isPremium={isPremium}
                />
            </Suspense>
        );
    } catch (error) {
        console.error("Student Dashboard Server Fetch Error:", error);
        throw error; // app/student/error.tsx shows a retry, instead of an empty dashboard that reads as "no tests, ₹0 due"
    }
}
