import Link from "next/link";

import { EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { EVIDENCE_COPY } from "@/lib/hackathon/elemental/team-evidence-copy";
import { STANDINGS_COPY } from "@/lib/hackathon/elemental/team-standings";

export type StaffMenuKey = "dashboard" | "teams" | "boards" | "profile";

/**
 * The four pages a mentor, judge or staff member moves between. The labels
 * are words those pages already use: the dashboard's schedule heading, the
 * all-teams and team-boards titles, and the profile page's title.
 */
export const STAFF_MENU: ReadonlyArray<{ key: StaffMenuKey; href: string; label: string }> = [
  { key: "dashboard", href: "/hackathon/mentor/dashboard", label: "ตารางของคุณ" },
  { key: "teams", href: "/hackathon/elemental/teams", label: STANDINGS_COPY.allTeams },
  { key: "boards", href: "/hackathon/elemental/team-boards", label: EVIDENCE_COPY.mentorTitle },
  { key: "profile", href: "/hackathon/mentor/profile", label: "โปรไฟล์ Mentor" },
];

/**
 * One strip of links across the Elemental mentor and staff pages (Big,
 * 2026-12-08), so nobody types a URL to get from their talks to the teams.
 *
 * It shows all four links to every viewer and leaves access to each page's
 * own gate: the dashboard and profile ask for the mentor login, the two team
 * pages for a staff role on Discord (checkMentorAccess). Working out the
 * other gate here would cost a Discord call or a mentor lookup on every page.
 * Render it only after the page's own gate has passed, and never for a
 * student (team notes shows it to staff only).
 *
 * `current` is the page being shown: it is text marked aria-current, not a
 * link to itself. Leave it out on a page that is none of the four. The strip
 * wraps instead of scrolling sideways, and takes the page's own font.
 */
export function StaffMenu({ current, className = "" }: { current?: StaffMenuKey; className?: string }) {
  const item = "inline-flex min-h-[44px] items-center text-[16px]";
  return (
    <nav className={`border-b pb-1 ${className}`} style={{ borderColor: G.rule }} aria-label="Mentor และทีมงาน">
      <ul className="flex flex-wrap gap-x-5">
        {STAFF_MENU.map((m) => (
          <li key={m.key}>
            {m.key === current ? (
              <span aria-current="page" className={item} style={{ color: G.text, fontWeight: 500 }}>
                {m.label}
              </span>
            ) : (
              <Link href={m.href} className={`${item} underline underline-offset-4`} style={{ color: G.secondary }}>
                {m.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
