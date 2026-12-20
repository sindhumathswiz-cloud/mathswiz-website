import { SignedOut } from '../_components/screen';
import React, { Suspense } from 'react';
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import StudentDashboardClient from "../dashboard/StudentDashboardClient";
import { unstable_noStore as noStore } from "next/cache";
import { isPremiumSubscription } from '@/lib/subscription';

export default async function StudentPaymentsPage() {
    noStore();
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id;

    if (!userId) return <SignedOut />;
    const user = await (prisma as any).user.findUnique({ where: { id: userId }, select: { subscription: true } });

    const payments = await (prisma as any).paymentRecord.findMany({
        where: { enrollment: { studentId: userId } },
        include: { enrollment: { include: { batch: true } } },
        orderBy: { dueDate: 'asc' }
    });

    const totalAmount = payments.reduce((sum: number, p: any) => sum + p.amount, 0);
    const totalPaid = payments
        .filter((p: any) => p.status === 'PAID')
        .reduce((sum: number, p: any) => sum + p.amount, 0);
    const totalOutstanding = payments
        .filter((p: any) => p.status !== 'PAID')
        .reduce((sum: number, p: any) => sum + p.amount, 0);
    
    const overdueAmount = payments
        // A fee the student has reported paying is not overdue while a teacher checks it.
        .filter((p: any) => p.status !== 'PAID' && p.status !== 'PENDING_VERIFICATION' && p.dueDate && new Date(p.dueDate) < new Date())
        .reduce((sum: number, p: any) => sum + p.amount, 0);

    return (
        <Suspense>
            <StudentDashboardClient
                initialEnrollments={[]}
                initialPayments={payments}
                initialSummary={{ totalAmount, totalPaid, totalOutstanding, overdueAmount }}
                initialMaterials={[]}
                initialTests={[]}
                initialAttempts={[]}
                initialGoal={null}
                defaultTab="payments"
                isPremium={isPremiumSubscription(user?.subscription)}
            />
        </Suspense>
    );
}
