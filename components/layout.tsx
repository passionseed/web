"use client";

import { MainNav } from "@/components/main-nav";
import { UserNav } from "@/components/user-nav";
// import { LavaFooter } from "@/components/lava-footer";
import { Button } from "@/components/ui/button";
import { createClient } from "@/utils/supabase/client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { GUIDE_SLUGS } from "@/lib/radar-guides";
import { usesSiteChrome } from "@/lib/site/public-routes";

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
    pathname === "/support" ||
    pathname === "/contact" ||
    pathname === "/link" ||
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
    <div className="flex min-h-screen flex-col bg-[#0d0d0d]">
      {!hideNavbar && (
        // `site-header`: a guide cover hides it with CSS (shell.css), so the
        // same URL with ?view=deck keeps the header without reading the query here.
        <header
          className={`site-header z-50 w-full border-b border-white/[0.06] bg-[#0d0d0d]/95 backdrop-blur supports-[backdrop-filter]:bg-[#0d0d0d]/60 ${
            isRadarRoute ? "relative" : "sticky top-0"
          }`}
        >
          <div className="container px-4 flex h-16 items-center">
            <MainNav isAuthenticated={!!user} />

            <div className="ml-auto flex items-center gap-3">
              {/* Language toggle - pill style */}
              <button
                onClick={toggleLanguage}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-300 text-gray-400 hover:text-white bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] hover:border-white/[0.12]"
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="w-6">{language === "en" ? "TH" : "EN"}</span>
              </button>

              {user ? (
                <UserNav user={user} />
              ) : (
                <Button asChild className="bg-white text-black hover:bg-gray-100 font-semibold rounded-full px-5">
                  <a href="/login">Sign In</a>
                </Button>
              )}
            </div>
          </div>
        </header>
      )}
      <main className="flex-1">{children}</main>
      {/* <LavaFooter /> */}
    </div>
  );
}
