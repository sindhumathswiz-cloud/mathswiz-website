import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requirePremiumTeacher } from "@/lib/teacher-api-guard";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const requestedTeacherId = searchParams.get("teacherId");
        const session = await getServerSession(authOptions);
        const guard = await requirePremiumTeacher(session);
        if (!guard.ok) return guard.response;

        const sessionUserId = guard.userId;
        // An admin sees every batch's classes unless they ask for one teacher's.
        const allBatches = guard.role === "ADMIN" && !requestedTeacherId;
        const activeTeacherId = guard.role === "ADMIN"
            ? (requestedTeacherId || sessionUserId)
            : sessionUserId;

        if (!activeTeacherId) {
            return NextResponse.json({ error: "Unauthorized: No valid session or ID found." }, { status: 401 });
        }

        // Fetch batches for this teacher
        const batches = await (prisma as any).batch.findMany({
            where: allBatches ? {} : { teacherId: activeTeacherId },
            select: { id: true, name: true }
        });

        const batchIds = batches.map((b: any) => b.id);

        // Fetch live classes for these batches
        const liveClasses = await (prisma as any).liveClass.findMany({
            where: { 
                batchId: { in: batchIds }
            },
            include: { batch: { select: { name: true } } },
            orderBy: { startTime: 'desc' },
            take: 100
        });

        return NextResponse.json({ success: true, liveClasses });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

