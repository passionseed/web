import "./site.css";

import Image from "next/image";
import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";
import { SITE_FOOTER_COLUMNS, SITE_LEGAL_LINKS, type HomeLink } from "@/lib/content/site";

function FooterLink({ link }: { link: HomeLink }) {
  const external = link.href.startsWith("http");
  return (
    <Link
      href={link.href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="inline-flex min-h-[44px] items-center text-[15px] transition-colors hover:text-[color:var(--site-amber)]"
      style={{ color: "var(--site-muted)" }}
    >
      {link.label}
    </Link>
  );
}

/** The one footer on every public page. Links come from lib/content/site.ts. */
export function SiteFooter() {
  return (
    <footer
      data-site-footer
      className="relative border-t"
      style={{ backgroundColor: "var(--site-ink)", borderColor: "var(--site-hair)" }}
    >
      <div className="site-wrap py-14 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className="max-w-xs">
            <Link href="/" className="inline-flex min-h-[44px] items-center gap-2.5">
              <Image src="/passion-seed-logo.png" alt="" width={32} height={32} unoptimized />
              <Wordmark className="text-xl" style={{ color: "var(--site-paper)" }} />
            </Link>
            <p className="mt-3 text-[15px] leading-relaxed" style={{ color: "var(--site-muted)" }}>
              โปรแกรมสั้นๆ ให้นักเรียน ม.ปลาย ลงมือสร้างของจริงด้วยตัวเอง
            </p>
          </div>
          {SITE_FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="text-sm font-semibold" style={{ color: "var(--site-paper)" }}>
                {column.title}
              </p>
              <ul className="mt-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <FooterLink link={link} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div
          className="mt-10 flex flex-col gap-2 border-t pt-5 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: "var(--site-hair)" }}
        >
          <p className="text-[13px]" style={{ color: "var(--site-muted)" }}>
            © {new Date().getFullYear()} PassionSeed · Bangkok
          </p>
          <ul className="flex gap-5">
            {SITE_LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <FooterLink link={link} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
