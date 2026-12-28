"use client";

import "./site.css";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { User } from "@supabase/supabase-js";

import { IntentLink } from "@/components/site/IntentLink";
import { LeadButton } from "@/components/home/LeadButton";
import { UserNav } from "@/components/user-nav";
import { SITE_NAV_LINKS, type HomeLink as HomeLinkItem } from "@/lib/content/site";
import type { LeadCta } from "@/lib/content/home-lead";
import { createClient } from "@/utils/supabase/client";
import { onSkyFrame } from "@/components/shift/high/map/frame";
import { LogoMark } from "@/components/brand/LogoMark";
import { Wordmark } from "@/components/brand/Wordmark";
import { staticFile } from "@/lib/media/static-file";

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

const DESKTOP_LINKS = SITE_NAV_LINKS.filter((link) => !link.menuOnly);

/** The link for this page, or for its section; among the links shown, the closest match wins (/shift-high/map over /shift-high). */
function isCurrent(pathname: string, href: string, links: HomeLinkItem[] = SITE_NAV_LINKS) {
  const matches = (h: string) => pathname === h || pathname.startsWith(`${h}/`);
  if (!matches(href)) return false;
  return !links.some((link) => link.href.length > href.length && matches(link.href));
}

function HomeLink({ onClick }: { onClick?: () => void }) {
  return (
    <IntentLink href="/" onClick={onClick} className="site-glass site-glass-pill gap-2.5 pl-2 pr-4" aria-label="passionseed หน้าแรก">
      <LogoMark />
      <Wordmark className="text-lg" style={{ color: "var(--site-paper)" }} />
    </IntentLink>
  );
}

function AccountLink({ user }: { user: User | null }) {
  if (user) return <UserNav user={user} />;
  return (
    <IntentLink href="/login" className="site-nav-link">
      เข้าสู่ระบบ
    </IntentLink>
  );
}

/**
 * The phone menu stays mounted so it can animate both ways: a glass sheet that
 * grows out of the menu circle, then the rows rise in one after another.
 * Closed, it is clipped to the circle, hidden and inert.
 */
function MobileMenu({
  open,
  user,
  cta,
  pathname,
  onClose,
}: {
  open: boolean;
  user: User | null;
  cta: LeadCta;
  pathname: string;
  onClose: () => void;
}) {
  let i = 0;
  const step = () => ({ "--i": i++ }) as CSSProperties;
  return (
    <div className="site-menu lg:hidden" id="site-menu" data-open={open} inert={!open}>
      <ul className="flex flex-col">
        {SITE_NAV_LINKS.map((link) => (
          <li key={link.href} className="site-menu-item" style={step()}>
            <IntentLink
              href={link.href}
              onClick={onClose}
              aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
              className="site-menu-link font-kodchasan"
            >
              {link.label}
            </IntentLink>
          </li>
        ))}
        <li className={`site-menu-item ${user ? "pt-5" : ""}`} style={step()}>
          {user ? (
            <UserNav user={user} />
          ) : (
            <IntentLink href="/login" onClick={onClose} className="site-menu-link site-menu-link-quiet">
              เข้าสู่ระบบ
            </IntentLink>
          )}
        </li>
      </ul>
      <div className="site-menu-item mt-8" style={step()}>
        <LeadButton cta={cta} label={cta.label} location="site_nav_mobile" className="site-lead w-full" />
      </div>
    </div>
  );
}

/** Two bars that cross into an X while the menu is open. */
function MenuIcon() {
  return (
    <span className="site-burger" aria-hidden>
      <span />
      <span />
    </span>
  );
}

/**
 * Public-site header: no bar. The logo sits in a glass pill on the left and
 * the menu in a glass circle on the right (Big, 2026-12-18), floating over
 * whatever the page draws, so nothing changes as the page scrolls. Desktop
 * shows the links in a second pill. The button asks for whatever leads right
 * now (lib/content/home-lead.ts), worked out on the server.
 */
/**
 * The desktop button to SHIFT High: its own rocket in the white circle (Big,
 * 2026-12-21: "just show the rocket", then "make it actually launch when
 * clicked"). It hovers and its engine revs every few seconds; on a click it
 * winds up, blasts off up and out of the corner with a trail, and the page
 * opens as it leaves. A new tab, a modified click or reduced motion just
 * follows the link.
 */
const LAUNCH_MS = 560;

function RocketLink({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    if (!launching) return;
    const go = window.setTimeout(() => router.push(href), LAUNCH_MS);
    // Already on SHIFT High (or the page is slow to change): a new rocket
    // rolls back into the circle.
    const reset = window.setTimeout(() => setLaunching(false), LAUNCH_MS + 900);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(reset);
    };
  }, [launching, href, router]);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    setLaunching(true);
  };

  return (
    <IntentLink
      href={href}
      onClick={onClick}
      aria-label={label}
      title={label}
      data-launching={launching || undefined}
      className="site-nav-rocket"
    >
      <span aria-hidden="true" className="site-nav-rocket-art">
        <span className="site-nav-rocket-fly">
          <span className="site-nav-rocket-trail" />
          {/* Lazy, because phones hide this button and should not download its art. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny fixed art, already sized WebP */}
          <img src={staticFile("/shift-high/scene/rocket-plume-nav.webp")} alt="" loading="lazy" className="site-nav-rocket-plume" />
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny fixed art, already sized WebP */}
          <img src={staticFile("/shift-high/scene/rocket-body-nav.webp")} alt="" loading="lazy" className="site-nav-rocket-hull" />
        </span>
      </span>
    </IntentLink>
  );
}

export function SiteNav({ cta }: { cta: LeadCta }) {
  const user = useSignedInUser();
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Liquid Glass's moving light, on our glass: the highlight round the pill
  // and the circle turns as the page scrolls, as if the light stayed put and
  // the glass moved under it. One custom property on the header per frame.
  useEffect(() => {
    const header = headerRef.current;
    if (!header || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return onSkyFrame((scrollY) => {
      header.style.setProperty("--site-spec", `${(150 + scrollY * 0.12) % 360}deg`);
    });
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    const button = buttonRef.current;
    if (!open || !header) return;
    // While the menu covers the screen, everything else in the site shell is
    // inert, so Tab and a screen reader stay on the logo, the button and the
    // menu.
    const behind = Array.from(header.parentElement?.children ?? []).filter(
      (el): el is HTMLElement => el !== header && el instanceof HTMLElement,
    );
    behind.forEach((el) => (el.inert = true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // The menu is phone-only: widening the window past it closes it.
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      behind.forEach((el) => (el.inert = false));
      // Focus inside the closing menu would be lost: hand it back to the button.
      const active = document.activeElement;
      if (!active || active === document.body || active.closest("#site-menu")) button?.focus();
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  return (
    <header ref={headerRef} data-site-header className="site-header-float">
      <a href="#site-content" className="site-skip site-glass site-glass-pill px-5">
        ข้ามไปที่เนื้อหา
      </a>
      <nav aria-label="เมนูหลัก" className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
        <HomeLink onClick={close} />

        <div className="hidden items-center gap-2 lg:flex">
          <ul className="site-glass site-glass-pill gap-6 px-6">
            {DESKTOP_LINKS.map((link) => (
              <li key={link.href}>
                <IntentLink
                  href={link.href}
                  aria-current={isCurrent(pathname, link.href, DESKTOP_LINKS) ? "page" : undefined}
                  className="site-nav-link"
                >
                  {link.label}
                </IntentLink>
              </li>
            ))}
            <li>
              <AccountLink user={user} />
            </li>
          </ul>
          {cta.kind === "shift-high" ? (
            <RocketLink href={cta.href} label={cta.label} />
          ) : (
            <LeadButton cta={cta} label={cta.short} location="site_nav" className="site-lead site-nav-cta" />
          )}
        </div>

        <button
          type="button"
          ref={buttonRef}
          onClick={() => setOpen((v) => !v)}
          className="site-glass site-glass-circle lg:hidden"
          aria-label="เมนู"
          aria-expanded={open}
          aria-controls="site-menu"
        >
          <MenuIcon />
        </button>
      </nav>

      <MobileMenu open={open} user={user} cta={cta} pathname={pathname} onClose={close} />
    </header>
  );
}
