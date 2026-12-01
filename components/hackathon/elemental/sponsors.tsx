import type { ReactNode } from "react";

export type SignedSponsor = {
  name: string;
  gives: string;
  logo: string;
  /** The sponsor's own site. Without one, the sponsor shows without a link. */
  href?: string;
};

/**
 * Sponsors who have signed. This is the one list every Elemental page reads,
 * so adding a sponsor is one edit: the packages block on both pages of the
 * A/B test (SponsorSection and classic/SponsorSection) and the landing's
 * credit row (SponsorCredits). Source: company-brain
 * private/hackathon-ops/sponsors.md.
 * - RDCW Slip Verify gave slip-check credits for Elemental sign-ups (RDCW email,
 *   2026-11-23) and was promised credit on the landing page (PR #391).
 * - AI-Kid School gave ฿1,000 cash for the prize pool, paid 2026-11-30. Its logo
 *   comes from AI-Kid School's own assets folder, set on a white tile. No
 *   website yet, so no link.
 */
export const SIGNED_SPONSORS: SignedSponsor[] = [
  {
    name: "RDCW Slip Verify",
    gives: "ตรวจสลิปค่าสมัครให้อัตโนมัติ",
    logo: "/hackathon/sponsors/rdcw.png",
    href: "https://slip.rdcw.co.th",
  },
  {
    name: "AI-Kid School",
    gives: "ร่วมสนับสนุนเงินรางวัล",
    logo: "/hackathon/sponsors/aiks.png",
  },
];

/** A sponsor's card: a link to its own site, or a plain block when it has none. */
export function SponsorLink({
  sponsor,
  className,
  children,
}: {
  sponsor: SignedSponsor;
  className: string;
  children: ReactNode;
}) {
  if (!sponsor.href) return <div className={className}>{children}</div>;
  return (
    <a
      href={sponsor.href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={`${className} hover:opacity-90`}
    >
      {children}
    </a>
  );
}
