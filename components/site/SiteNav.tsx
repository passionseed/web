"use client";

import "./site.css";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Menu, X } from "lucide-react";

import { LeadButton } from "@/components/home/LeadButton";
import { UserNav } from "@/components/user-nav";
import { SITE_NAV_LINKS } from "@/lib/content/site";
import type { LeadCta } from "@/lib/content/home-lead";
import { createClient } from "@/utils/supabase/client";
import { Wordmark } from "@/components/brand/Wordmark";

function useSignedInUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setUser(data.user))
      .catch(() => {});
  }, []);
  return user;
}

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function HomeLink({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="site-glass site-glass-pill gap-2.5 pl-2 pr-4" aria-label="passionseed หน้าแรก">
      <Image src="/passion-seed-logo.png" alt="" width={30} height={30} unoptimized />
      <Wordmark className="text-lg" style={{ color: "var(--site-paper)" }} />
    </Link>
  );
}

function AccountLink({ user }: { user: User | null }) {
  if (user) return <UserNav user={user} />;
  return (
    <Link href="/login" className="site-nav-link">
      เข้าสู่ระบบ
    </Link>
  );
}

function MobileMenu({ user, cta, pathname, onClose }: { user: User | null; cta: LeadCta; pathname: string; onClose: () => void }) {
  return (
    <div className="site-menu md:hidden" id="site-menu">
      <ul className="flex flex-col">
        {SITE_NAV_LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onClose}
              aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
              className="site-menu-link font-kodchasan"
            >
              {link.label}
            </Link>
          </li>
        ))}
        <li className={user ? "pt-5" : undefined}>
          {user ? (
            <UserNav user={user} />
          ) : (
            <Link href="/login" onClick={onClose} className="site-menu-link site-menu-link-quiet">
              เข้าสู่ระบบ
            </Link>
          )}
        </li>
      </ul>
      <LeadButton cta={cta} label={cta.label} location="site_nav_mobile" className="site-lead mt-8 w-full" />
    </div>
  );
}

/**
 * Public-site header: no bar. The logo sits in a glass pill on the left and
 * the menu in a glass circle on the right (Big, 2026-12-18), floating over
 * whatever the page draws, so nothing changes as the page scrolls. Desktop
 * shows the links in a second pill. The button asks for whatever leads right
 * now (lib/content/home-lead.ts), worked out on the server.
 */
export function SiteNav({ cta }: { cta: LeadCta }) {
  const user = useSignedInUser();
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header data-site-header className="site-header-float">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
        <HomeLink onClick={close} />

        <div className="hidden items-center gap-2 md:flex">
          <ul className="site-glass site-glass-pill gap-6 px-6">
            {SITE_NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
                  className="site-nav-link"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <AccountLink user={user} />
            </li>
          </ul>
          <LeadButton cta={cta} label={cta.short} location="site_nav" className="site-lead site-nav-cta" />
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="site-glass site-glass-circle md:hidden"
          aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
          aria-expanded={open}
          aria-controls="site-menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {open && <MobileMenu user={user} cta={cta} pathname={pathname} onClose={close} />}
    </header>
  );
}
