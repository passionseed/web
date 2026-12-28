/**
 * The site header and footer, shared by every public page
 * (components/site/SiteChrome). Only what is live: programs that ended
 * (SHIFT 7-Day Sandbox as a name, TechSeed Gallery) stay off.
 */

import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

export interface HomeLink {
  href: string;
  label: string;
  /** In the phone menu only: the desktop bar has no room for a sub-page. */
  menuOnly?: boolean;
}

export interface FooterColumn {
  title: string;
  links: HomeLink[];
}

export const GALLERY_HREF = "/hackathon/elemental/gallery";
export const INSTAGRAM_URL = "https://www.instagram.com/passion_seed.th";

export const SITE_NAV_LINKS: HomeLink[] = [
  { href: "/shift-high", label: "SHIFT High" },
  { href: "/shift-high/map", label: "แผนที่ SHIFT High", menuOnly: true },
  { href: "/shift", label: "SHIFT" },
  { href: GALLERY_HREF, label: "ผลงาน Hackathon" },
  { href: "/radar", label: "Career Radar" },
  { href: "/about", label: "เกี่ยวกับเรา" },
];

export const SITE_FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "โปรแกรม",
    links: [
      { href: "/shift-high", label: "SHIFT High" },
      { href: "/shift-high/map", label: "แผนที่ SHIFT High" },
      { href: "/shift", label: "SHIFT" },
      { href: GALLERY_HREF, label: "ผลงาน Elemental Hackathon" },
      { href: "/radar", label: "Career Radar" },
    ],
  },
  {
    title: "ติดต่อ",
    links: [
      { href: SHIFT_PAYMENT.lineUrl, label: `LINE ${SHIFT_PAYMENT.lineId}` },
      { href: INSTAGRAM_URL, label: "Instagram" },
      { href: "/about", label: "เกี่ยวกับเรา" },
    ],
  },
];

export const SITE_LEGAL_LINKS: HomeLink[] = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
];
