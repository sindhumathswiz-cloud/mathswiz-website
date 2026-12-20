import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { isPremiumSubscription } from "@/lib/subscription";

// Graph pages long lists (teams, members) with @odata.nextLink; read every page.
async function graphGetAll(url: string, accessToken: string): Promise<{ ok: boolean; status: number; error?: string; value: any[] }> {
    const value: any[] = [];
    let next: string | undefined = url;
    for (let page = 0; next && page < 50; page++) {
        const res: Response = await fetch(next, { headers: { Authorization: `Bearer ${accessToken}` } });
        const body: any = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, status: res.status, error: body.error?.message || res.statusText, value };
        value.push(...(body.value || []));
        next = body['@odata.nextLink'];
    }
    return { ok: true, status: 200, value };
}

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    const callerRole = (session?.user as any)?.role;
    if (!session || (callerRole !== "TEACHER" && callerRole !== "ADMIN")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (callerRole === "TEACHER") {
        const caller = await prisma.user.findUnique({ where: { id: (session.user as any).id }, select: { subscription: true } });
        if (!isPremiumSubscription(caller?.subscription)) {
            return NextResponse.json({ error: "This feature requires a premium subscription." }, { status: 403 });
        }
    }

    try {
        const body = await req.json().catch(() => ({}));
        const { autoDiscovery = true } = body;
        const accessToken = (session as any).accessToken;
        const teacherId = (session as any).user.id;
        const teacherEmail = (session as any).user.email?.toLowerCase();

        if (!accessToken) {
            return NextResponse.json({ error: "Microsoft Account not linked or session expired. Please re-login via Azure AD." }, { status: 400 });
        }

        let studentsSynced = 0;
        let batchesSynced = 0;
        const syncLogs: string[] = [];

        // 0. Ensure we have a valid database ID for the teacher (FK constraint safety)
        const dbTeacher = await prisma.user.findUnique({
            where: { id: teacherId }
        });
        
        if (!dbTeacher) {
            return NextResponse.json({ 
                error: `User "${(session.user as any).email}" not found in database. Please logout and re-login to synchronize your account properly.`,
                logs: syncLogs
            }, { status: 400 });
        }
        
        const validTeacherId = dbTeacher.id;
        syncLogs.push(`Teacher Identity Verified: ${dbTeacher.email} (ID: ${validTeacherId})`);

        // 1. Fetch all Teams the user has joined
        const teamsRes = await graphGetAll('https://graph.microsoft.com/v1.0/me/joinedTeams', accessToken);
        if (!teamsRes.ok) {
            const errText = teamsRes.error || "Unknown Graph Error";
            syncLogs.push(`Graph API /me/joinedTeams failed: ${teamsRes.status} - ${errText}`);
            console.error(`[teams-sync] /me/joinedTeams failed: ${teamsRes.status} ${errText}`);
            // 401: the Microsoft sign-in expired or was revoked. 403: a permission is missing.
            // Both are fixed by signing in with Microsoft again, not by retrying.
            if (teamsRes.status === 401 || teamsRes.status === 403) {
                return NextResponse.json({
                    error: "Your Microsoft connection has expired. Click Connect Microsoft Teams (or sign in with Microsoft again), then sync.",
                    reconnect: true,
                    logs: syncLogs,
                }, { status: 401 });
            }
            return NextResponse.json({
                error: `Microsoft Teams didn't respond properly (${teamsRes.status}): ${errText}. Please try again in a minute.`,
                logs: syncLogs
            }, { status: 502 });
        }
        const msTeams: any[] = teamsRes.value;
        syncLogs.push(`Found ${msTeams.length} Microsoft Teams you belong to: ${msTeams.map((t: any) => t.displayName).join(', ') || 'none'}.`);
        // What each team brought in, for the dashboard to show.
        const teamReports: { team: string; members: number; imported: number; skipped: string[] }[] = [];

        for (const team of msTeams) {
            syncLogs.push(`Processing Team: "${team.displayName}" (${team.id})`);
            
            // --- UPSERT BATCH ---
            let teamChatUrl = `https://teams.microsoft.com/l/team/${team.id}/conversations`;
            let oneNoteUrl: string | null = null;

            // --- 🚀 PARALLEL RESOURCE DISCOVERY ---
            const [notebookRes, channelRes, eventsRes] = await Promise.all([
                fetch(`https://graph.microsoft.com/v1.0/groups/${team.id}/onenote/notebooks`, { headers: { 'Authorization': `Bearer ${accessToken}` } }),
                fetch(`https://graph.microsoft.com/v1.0/teams/${team.id}/channels`, { headers: { 'Authorization': `Bearer ${accessToken}` } }),
                fetch(`https://graph.microsoft.com/v1.0/groups/${team.id}/events?$top=50&$orderby=start/dateTime desc`, { headers: { 'Authorization': `Bearer ${accessToken}` } })
            ]);

            // 📗 Notebook Logic (Optimized)
            if (notebookRes.ok) {
                try {
                    const notebookData = await notebookRes.json();
                    const notebooks = notebookData?.value || [];
                    const targetNb = notebooks.find((nb: any) => nb.displayName?.toLowerCase().includes('class')) || notebooks[0];
                    if (targetNb) oneNoteUrl = targetNb.links?.oneNoteWebUrl?.href || targetNb.links?.oneNoteClientUrl?.href || null;
                } catch(e) {}
            }

            // 💬 Channel Logic (Optimized)
            if (channelRes.ok) {
                try {
                    const channels = await channelRes.json();
                    const general = channels.value?.find((c: any) => c.displayName === 'General') || channels.value?.[0];
                    if (general?.webUrl) teamChatUrl = general.webUrl;
                } catch(e) {}
            }

            // --- UPSERT BATCH ---
            let batch = await prisma.batch.findUnique({ where: { microsoftTeamId: team.id } });
            if (batch && session.user.role !== "ADMIN" && batch.teacherId !== validTeacherId) {
                syncLogs.push(`Skipped Team "${team.displayName}": it is already linked to another teacher.`);
                continue;
            }
            if (!batch) {
                batch = await prisma.batch.findFirst({ where: { name: team.displayName, teacherId: validTeacherId } });
            }

            if (batch) {
                batch = await prisma.batch.update({
                    where: { id: batch.id },
                    data: {
                        microsoftTeamId: team.id,
                        oneNoteUrl,
                        teamChatUrl,
                        ...(session.user.role === "ADMIN" ? { teacherId: validTeacherId } : {}),
                    }
                });
            } else {
                batch = await prisma.batch.create({
                    data: {
                        name: team.displayName,
                        code: team.displayName.replace(/\s+/g, '').substring(0, 8).toUpperCase() + Math.floor(Math.random()*1000),
                        teacherId: validTeacherId,
                        microsoftTeamId: team.id,
                        oneNoteUrl,
                        teamChatUrl
                    }
                });
            }
            batchesSynced++;

            // --- 👥 ROSTER SYNC ---
            // Every member except the team's owners (the teachers) is imported as an
            // approved Premium student and enrolled in the batch. One failed member is
            // recorded and skipped; it never stops the rest of the team.
            const report = { team: team.displayName, members: 0, imported: 0, skipped: [] as string[] };
            teamReports.push(report);
            const membersRes = await graphGetAll(`https://graph.microsoft.com/v1.0/teams/${team.id}/members`, accessToken);
            if (!membersRes.ok) {
                report.skipped.push(`Could not read the members (${membersRes.status}: ${membersRes.error})`);
                syncLogs.push(`Members of "${team.displayName}" could not be read: ${membersRes.status} ${membersRes.error}`);
            }
            for (const member of membersRes.value) {
                const name = member.displayName || 'A member';
                const microsoftUserId: string | undefined = member.userId || undefined;
                if (Array.isArray(member.roles) && member.roles.includes('owner')) continue;
                report.members++;
                try {
                    let memberEmail: string | undefined = member.email || member.mail || member.userPrincipalName;
                    if (!memberEmail && microsoftUserId) {
                        const u = await fetch(`https://graph.microsoft.com/v1.0/users/${microsoftUserId}?$select=mail,userPrincipalName`, { headers: { Authorization: `Bearer ${accessToken}` } });
                        if (u.ok) {
                            const ud = await u.json();
                            memberEmail = ud.mail || ud.userPrincipalName;
                        }
                    }
                    if (!memberEmail) {
                        report.skipped.push(`${name}: Microsoft gives no email address`);
                        continue;
                    }
                    const email = memberEmail.toLowerCase();
                    if (email === teacherEmail) continue;

                    // The same person may already have an account under their Microsoft id.
                    const existing =
                        (microsoftUserId ? await prisma.user.findUnique({ where: { microsoftId: microsoftUserId } }) : null) ??
                        await prisma.user.findUnique({ where: { email } });

                    let studentId: string;
                    if (existing) {
                        if (existing.accountStatus === 'BLOCKED') {
                            report.skipped.push(`${name}: the account is blocked in Mathswiz`);
                            continue;
                        }
                        const isStudent = existing.role === 'STUDENT';
                        const updated = await prisma.user.update({
                            where: { id: existing.id },
                            data: {
                                ...(microsoftUserId && !existing.microsoftId ? { microsoftId: microsoftUserId } : {}),
                                ...(isStudent ? { accountStatus: 'APPROVED', subscription: 'PREMIUM' } : {}),
                            },
                        });
                        studentId = updated.id;
                    } else {
                        const created = await prisma.user.create({
                            data: {
                                email,
                                microsoftId: microsoftUserId,
                                firstName: name.split(' ')[0] || 'Student',
                                lastName: name.split(' ').slice(1).join(' ') || '',
                                role: 'STUDENT',
                                accountStatus: 'APPROVED',
                                // A member of a class team is an enrolled, paying student.
                                subscription: 'PREMIUM',
                            },
                        });
                        studentId = created.id;
                    }
                    await prisma.batchEnrollment.upsert({
                        where: { batchId_studentId: { batchId: batch.id, studentId } },
                        update: { status: 'APPROVED' },
                        create: { batchId: batch.id, studentId, status: 'APPROVED' },
                    });
                    report.imported++;
                    studentsSynced++;
                } catch (e: any) {
                    report.skipped.push(`${name}: ${e?.code === 'P2002' ? 'another account already uses this email or Microsoft id' : 'could not be saved'}`);
                    console.error(`[teams-sync] ${team.displayName}: ${name}`, e?.message);
                }
            }
            syncLogs.push(`"${team.displayName}": ${report.imported} of ${report.members} students imported${report.skipped.length ? `, ${report.skipped.length} skipped` : ''}.`);

            // --- 📅 CALENDAR & RECORDING SYNC (Fast Discovery) ---
            if (eventsRes.ok) {
                try {
                    const eventsData = await eventsRes.json();
                    const events = eventsData.value || [];
                    // Limit heavy recording search to only the most recent 5 events
                    const recentEvents = events.slice(0, 5);

                    for (const ev of events) {
                        const startTime = new Date(ev.start?.dateTime + 'Z');
                        const endTime = new Date(ev.end?.dateTime + 'Z');
                        const isPast = new Date() > endTime;
                        const isRecent = recentEvents.some((re: any) => re.id === ev.id);
                        let recordingUrl = null;

                        if (isPast && isRecent && ev.onlineMeeting?.joinUrl) {
                            try {
                                const mLookup = await fetch(`https://graph.microsoft.com/v1.0/me/onlineMeetings?$filter=JoinWebUrl eq '${ev.onlineMeeting.joinUrl}'`, { headers: { 'Authorization': `Bearer ${accessToken}` } });
                                const mData = await mLookup.json();
                                const mId = mData.value?.[0]?.id;
                                if (mId) {
                                    const rRes = await fetch(`https://graph.microsoft.com/v1.0/me/onlineMeetings/${mId}/recordings`, { headers: { 'Authorization': `Bearer ${accessToken}` } });
                                    const rData = await rRes.json();
                                    recordingUrl = rData.value?.[0]?.contentUrl || null;
                                }
                            } catch (e) {}
                        }

                        const meetingUrl = ev.onlineMeeting?.joinUrl || teamChatUrl;
                        await prisma.liveClass.upsert({
                            where: { eventId: ev.id },
                            update: { 
                                startTime, 
                                endTime, 
                                meetingUrl, 
                                title: ev.subject, 
                                recordingUrl: (recordingUrl ?? undefined) as any
                            },
                            create: { 
                                batchId: batch.id, 
                                eventId: ev.id, 
                                title: ev.subject, 
                                startTime, 
                                endTime, 
                                meetingUrl, 
                                recordingUrl: (recordingUrl ?? undefined) as any
                            }
                        });
                    }
                } catch(e) {}
            }
        }

        return NextResponse.json({ 
            success: true, 
            message: `Sync complete: ${batchesSynced} batches and ${studentsSynced} students from Microsoft Teams.`,
            teams: teamReports,
            count: batchesSynced,
            studentsSynced,
            logs: syncLogs
        });

    } catch (error: any) {
        console.error("Sync Error:", error);
        return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
    }
}

