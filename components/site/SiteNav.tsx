"use client";

import "./site.css";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Menu, X } from "lucide-react";

import { LeadButton } from "@/components/home/LeadButton";
import { INK, paper } from "@/components/shift/ShiftRiso";
import { UserNav } from "@/components/user-nav";
import { SITE_NAV_LINKS } from "@/lib/content/site";
import type { LeadCta } from "@/lib/content/home-lead";
import { createClient } from "@/utils/supabase/client";
import { Wordmark } from "@/components/brand/Wordmark";

/** Past this scroll depth the bar gets its ink backing so links stay legible. */
const SOLID_AFTER_PX = 24;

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

function useScrolledPast(px: number) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > px);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [px]);
  return scrolled;
}

function HomeLink() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <Image src="/passion-seed-logo.png" alt="" width={32} height={32} unoptimized />
      <Wordmark className="text-xl" style={{ color: INK.paper }} />
    </Link>
  );
}

function AccountLink({ user }: { user: User | null }) {
  if (user) return <UserNav user={user} />;
  return (
    <Link
      href="/login"
      className="text-sm font-semibold transition-opacity hover:opacity-100"
      style={{ color: INK.paper, opacity: 0.75 }}
    >
      เข้าสู่ระบบ
    </Link>
  );
}

function MobileMenu({ user, cta, onClose }: { user: User | null; cta: LeadCta; onClose: () => void }) {
  return (
    <div
      className="border-t px-5 pb-8 pt-4 md:hidden"
      style={{ backgroundColor: INK.black, borderColor: paper("1f") }}
    >
      <ul className="flex flex-col">
        {SITE_NAV_LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onClose}
              className="block border-b py-4 font-kodchasan text-lg font-semibold"
              style={{ borderColor: paper("1f"), color: INK.paper }}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center justify-between gap-4">
        <AccountLink user={user} />
        <LeadButton cta={cta} label={cta.short} location="site_nav_mobile" className="!px-5 !py-2.5 !text-sm" />
      </div>
    </div>
  );
}

/**
 * Public-site navbar in the SHIFT riso palette. Transparent over the hero
 * sky, ink-backed once the page scrolls. Its button asks for whatever leads
 * right now (lib/content/home-lead.ts), worked out on the server.
 */
export function SiteNav({ cta }: { cta: LeadCta }) {
  const user = useSignedInUser();
  const scrolled = useScrolledPast(SOLID_AFTER_PX);
  const [open, setOpen] = useState(false);
  const solid = scrolled || open;

  return (
    // The ink backing switches on at once: fading it cost Safari a 50 to 100 ms frame on every first scroll.
    <header
      data-site-header
      className="fixed inset-x-0 top-0 z-50 border-b"
      style={{
        backgroundColor: solid ? INK.black : "transparent",
        borderColor: solid ? paper("1f") : "transparent",
      }}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <HomeLink />

        <ul className="hidden items-center gap-7 md:flex">
          {SITE_NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="text-sm font-semibold transition-colors hover:text-[#ffe800]"
                style={{ color: paper("d9") }}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-5 md:flex">
          <AccountLink user={user} />
          <LeadButton cta={cta} label={cta.short} location="site_nav" className="!px-5 !py-2 !text-sm" />
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="-mr-2 p-2 md:hidden"
          style={{ color: INK.paper }}
          aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && <MobileMenu user={user} cta={cta} onClose={() => setOpen(false)} />}
    </header>
  );
}
