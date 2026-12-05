import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { parentLinkExpiry, thaiShortDate } from "@/lib/hackathon/elemental/research";
import { buildElementalParentEmail } from "@/lib/hackathon/elemental/research-email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Parent email demo", robots: { index: false, follow: false } };

/**
 * The email a parent gets, with made-up data, as a mail app would show it.
 * Nothing is sent. Its button opens the parent page demo. Local dev and
 * Vercel previews only.
 */
export default async function ParentEmailDemoPage() {
  if (!demoPagesAllowed()) notFound();
  const email = buildElementalParentEmail({
    nickname: "มิว",
    url: "/hackathon/elemental/parent/demo",
    until: thaiShortDate(parentLinkExpiry().toISOString()),
  });
  return (
    <main className="min-h-[100dvh] bg-white px-4 py-6 text-[#1f1a17]">
      <div className="mx-auto max-w-xl space-y-4">
        <header className="space-y-1 border-b border-neutral-200 pb-3 text-sm">
          <p className="text-neutral-500">PassionSeed</p>
          <p className="text-base font-semibold">{email.subject}</p>
        </header>
        {/* Built by buildElementalParentEmail, which escapes every value it puts in. */}
        <div dangerouslySetInnerHTML={{ __html: email.html }} />
      </div>
    </main>
  );
}
