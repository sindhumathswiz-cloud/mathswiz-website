import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { SiteTextEditor } from "@/components/admin/SiteTextEditor";

/** Manage website: the wording of every public page and the sign-in screens, edited on staging and published to live. */
export default async function ManageWebsitePage() {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "ADMIN") {
        redirect("/login");
    }

    return (
        <div className="mx-auto grid max-w-6xl gap-6 p-4 sm:p-8">
            <div className="grid gap-2">
                <h1 className="font-display text-3xl font-semibold text-foreground">Website text</h1>
                <p className="max-w-[65ch] text-muted-ink">Change the wording of the public pages. Save keeps a change on this staging site so you can check it; Publish to live puts that page&rsquo;s saved text on the live site.</p>
            </div>
            <SiteTextEditor />
        </div>
    );
}
