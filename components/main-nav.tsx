"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { Lockup } from "@/components/brand/Lockup";
import { highAnuphan } from "@/components/shift/high/fonts";
import { useLanguage } from "@/lib/i18n/language-context";
import { checkClientAuth } from "@/lib/supabase/auth-client";

import styles from "./app-header.module.css";

type NavItem = { href: string; label: { en: string; th: string } };

/** Shown to everyone, signed in or not. */
const HACKATHON: NavItem = { href: "/hackathon", label: { en: "Hackathon", th: "Hackathon" } };

const SIGNED_IN_ITEMS: NavItem[] = [
  { href: "/about", label: { en: "About", th: "เกี่ยวกับ" } },
  { href: "/map", label: { en: "Pathlab", th: "Pathlab" } },
  { href: "/me", label: { en: "My Path", th: "เส้นทางของฉัน" } },
  { href: "/radar", label: { en: "Radar", th: "เรดาร์" } },
  { href: "/whiteboard", label: { en: "Whiteboard", th: "ไวท์บอร์ด" } },
];

const BUILD: NavItem = { href: "/build", label: { en: "Build", th: "สร้าง" } };

function useBuildAccess() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    void checkClientAuth("passion-seed-team").then(({ hasRole }) => setAllowed(!!hasRole));
  }, []);
  return allowed;
}

/**
 * The row inside the signed-in tools' header: the lockup, the links (a menu
 * on phones) and, between them, whatever the header passes in (language,
 * account).
 */
export function MainNav({ isAuthenticated = false, children }: { isAuthenticated?: boolean; children?: ReactNode }) {
  const hasBuildAccess = useBuildAccess();
  const pathname = usePathname() ?? "";
  const { language } = useLanguage();

  const items = isAuthenticated
    ? [...SIGNED_IN_ITEMS, HACKATHON, ...(hasBuildAccess ? [BUILD] : [])]
    : [HACKATHON];
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className={styles.row}>
      <Link href="/" className={styles.home} aria-label="passionseed หน้าแรก">
        <Lockup />
      </Link>
      <nav className={styles.links} aria-label={language === "th" ? "การนำทาง" : "Navigation"}>
        {items.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined} className={styles.link}>
            {item.label[language]}
          </Link>
        ))}
      </nav>
      {children}
      <PhoneMenu items={items} isCurrent={isCurrent} />
    </div>
  );
}

function PhoneMenu({ items, isCurrent }: { items: NavItem[]; isCurrent: (href: string) => boolean }) {
  const [open, setOpen] = useState(false);
  const { language, setLanguage } = useLanguage();
  const step = (i: number) => ({ "--i": i }) as CSSProperties;

  // Turning a tablet can bring the desktop links back while the menu is open.
  useEffect(() => {
    if (!open) return;
    const close = () => window.innerWidth >= 1024 && setOpen(false);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger className={`${styles.round} ${styles.menuButton}`} aria-label={language === "en" ? "Toggle menu" : "เมนู"}>
        <span className={styles.burger} aria-hidden />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content aria-describedby={undefined} className={`${styles.bar} ${styles.menu} ${highAnuphan.variable}`}>
          <div className={styles.row}>
            <Link href="/" onClick={() => setOpen(false)} className={styles.home} aria-label="passionseed หน้าแรก">
              <Lockup />
            </Link>
            <DialogPrimitive.Close className={styles.round} aria-label={language === "en" ? "Close menu" : "ปิด"}>
              <X className="h-5 w-5" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <nav className={styles.items}>
            <DialogPrimitive.Title className="sr-only">{language === "th" ? "การนำทาง" : "Navigation"}</DialogPrimitive.Title>
            {items.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={isCurrent(item.href) ? "page" : undefined}
                className={styles.item}
                style={step(i)}
              >
                {item.label[language]}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => setLanguage(language === "en" ? "th" : "en")}
              className={styles.item}
              style={step(items.length)}
            >
              {language === "en" ? "ภาษาไทย" : "English"}
            </button>
          </nav>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
