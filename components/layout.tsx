"use client";

import { MainNav } from "@/components/main-nav";
import { UserNav } from "@/components/user-nav";
import { createClient } from "@/utils/supabase/client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useLanguage } from "@/lib/i18n/language-context";
import { GUIDE_SLUGS } from "@/lib/radar-guides";
import { usesSiteChrome } from "@/lib/site/public-routes";
import { highAnuphan } from "@/components/shift/high/fonts";

import styles from "./app-header.module.css";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [user, setUser] = useState<User | null>(null);
  const pathname = usePathname();
  const { language, setLanguage } = useLanguage();

  // Hide navbar for profile completion pages, hackathon page, beta page, and landing page
  // Landing page has its own header in LandingPageWrapper
  // Only compute after mount to avoid hydration mismatch (pathname is null on server)
  const isPublicHackathonRoute =
    pathname?.startsWith("/hackathon") && !pathname?.startsWith("/admin");
  const isRadarRoute =
    pathname === "/radar" ||
    pathname?.startsWith("/radar/") ||
    pathname === "/faculty-radar" ||
    pathname?.startsWith("/faculty-radar/");

  // A code guide's levels (/radar/<guide>/<level>) are a full-screen game with
  // their own header and sticky nav. Not /radar/skills/x or /radar/territory/x.
  const pathParts = pathname?.split("/") ?? [];
  const isRadarGuideLevel =
    pathParts.length === 4 && pathParts[1] === "radar" && GUIDE_SLUGS.includes(pathParts[2]) && pathParts[3] !== "";

  // Public pages wear the site header (components/site/SiteChrome) instead.
  const hideNavbar =
    usesSiteChrome(pathname) ||
    pathname === "/admin" ||
    pathname?.startsWith("/admin/") ||
    pathname === "/" ||
    // About shares the home page's riso nav and footer (components/site)
    pathname === "/about" ||
    pathname === "/experimental-graphic" ||
    pathname === "/experimental-wall" ||
    pathname === "/business-model-canvas" ||
    // SHIFT landing is a standalone shareable page with its own sticky CTA
    pathname?.startsWith("/shift") ||
    // The platform preview has its own bar (components/next/ui/Shell.tsx).
    pathname === "/next" ||
    pathname?.startsWith("/next/") ||
    // Request for Winners pages carry their own top bar.
    pathname?.startsWith("/request-for-winners") ||
    // Certificate verification is a standalone public credential page
    pathname?.startsWith("/c/") ||
    pathname?.startsWith("/slide") ||
    // Whiteboards are a full-screen canvas; the board list keeps the site chrome
    pathname?.startsWith("/whiteboard/") ||
    pathname?.startsWith("/worksheet") ||
    // Tips links are a pass-through to a PDF: spinner only, no site chrome
    pathname?.startsWith("/tips") ||
    // Elemental live room: phone page and projector screen, no site chrome
    pathname === "/live" ||
    pathname?.startsWith("/live/") ||
    pathname?.startsWith("/talent") ||
    // BAScii internship listing is a standalone poster-style page with its own Apply buttons
    pathname === "/internship" ||
    pathname?.startsWith("/pathlab") ||
    pathname?.startsWith("/plan") ||
    pathname?.includes("finish-profile") ||
    pathname?.includes("complete-profile") ||
    pathname === "/login" ||
    pathname === "/onboard" ||
    pathname?.startsWith("/onboard/") ||
    isPublicHackathonRoute ||
    pathname?.includes("/app/beta") ||
    pathname?.startsWith("/expert-interview") ||
    // Phone voice recording studio uses its own full-height mobile chrome
    pathname === "/studio/radar-voice" ||
    pathname?.startsWith("/studio/radar-voice/") ||
    // Map editor is a fixed full-page workspace
    (pathname?.startsWith("/map/") && pathname?.endsWith("/edit")) ||
    isRadarGuideLevel;

  useEffect(() => {
    async function getUser() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        setUser(user);
      } catch {
        // Supabase unreachable — stay as logged-out state
      }
    }
    getUser();
  }, []);

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "th" : "en");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#080811]">
      {!hideNavbar && (
        // `site-header`: a guide cover hides it with CSS (shell.css), so the
        // same URL with ?view=deck keeps the header without reading the query here.
        <header
          className={`site-header ${styles.bar} ${styles.header} ${highAnuphan.variable} ${
            isRadarRoute ? "relative" : "sticky top-0"
          }`}
        >
          <MainNav isAuthenticated={!!user}>
            {/* On phones the switch is in the menu. */}
            <button
              type="button"
              onClick={toggleLanguage}
              className={styles.language}
              aria-label={language === "en" ? "ภาษาไทย" : "English"}
            >
              {language === "en" ? "TH" : "EN"}
            </button>
            {user ? (
              <span className={styles.round}>
                <UserNav user={user} />
              </span>
            ) : (
              <a href="/login" className={styles.signIn}>
                {language === "en" ? "Sign In" : "เข้าสู่ระบบ"}
              </a>
            )}
          </MainNav>
        </header>
      )}
      <main className="flex-1">{children}</main>
      {/* <LavaFooter /> */}
    </div>
  );
}
