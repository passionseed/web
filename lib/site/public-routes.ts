/**
 * The public pages that share one header, one footer and one look
 * (components/site/SiteChrome). The header test, `pnpm check:scroll` and
 * the contact sheet all read this list, so a page added here is checked
 * everywhere at once.
 *
 * `file` is the App Router page that renders the route, for the static
 * header test. `path` is what a browser opens.
 */
export interface PublicRoute {
  name: string;
  path: string;
  file: string;
}

export const PUBLIC_ROUTES: PublicRoute[] = [
  { name: "home", path: "/", file: "app/page.tsx" },
  { name: "about", path: "/about", file: "app/about/page.tsx" },
  { name: "shift-high", path: "/shift-high", file: "app/shift-high/page.tsx" },
  { name: "shift-high-check", path: "/shift-high/check", file: "app/shift-high/check/page.tsx" },
  { name: "shift-high-kit-1", path: "/shift-high/kit/find-users", file: "app/shift-high/kit/find-users/page.tsx" },
  { name: "shift-high-map", path: "/shift-high/map", file: "app/shift-high/map/page.tsx" },
  { name: "shift-high-skills", path: "/shift-high/skills", file: "app/shift-high/skills/page.tsx" },
  { name: "shift-high-curriculum", path: "/shift-high/curriculum", file: "app/shift-high/curriculum/page.tsx" },
  { name: "request-for-winners", path: "/request-for-winners", file: "app/request-for-winners/page.tsx" },
  { name: "rfw-welcome", path: "/request-for-winners/welcome", file: "app/request-for-winners/welcome/page.tsx" },
  { name: "rfw-parent", path: "/request-for-winners/parent", file: "app/request-for-winners/parent/page.tsx" },
  { name: "shift", path: "/shift", file: "app/shift/page.tsx" },
  { name: "elemental", path: "/hackathon/elemental", file: "app/hackathon/elemental/page.tsx" },
  { name: "gallery", path: "/hackathon/elemental/gallery", file: "app/hackathon/elemental/gallery/page.tsx" },
  /* ":first" means the first project the gallery links to (resolved by the browser scripts). */
  { name: "gallery-project", path: "/hackathon/elemental/gallery/:first", file: "app/hackathon/elemental/gallery/[id]/page.tsx" },
  { name: "radar", path: "/radar", file: "app/radar/page.tsx" },
  { name: "worksheet", path: "/worksheet", file: "app/worksheet/page.tsx" },
  { name: "contact", path: "/contact", file: "app/contact/page.tsx" },
  { name: "download", path: "/download", file: "app/download/page.tsx" },
  { name: "privacy", path: "/privacy", file: "app/privacy/page.tsx" },
  { name: "terms", path: "/terms", file: "app/terms/page.tsx" },
  { name: "cookies", path: "/cookies", file: "app/cookies/page.tsx" },
  { name: "login", path: "/login", file: "app/login/page.tsx" },
  { name: "forgot-password", path: "/forgot-password", file: "app/forgot-password/page.tsx" },
  { name: "reset-password", path: "/reset-password", file: "app/reset-password/page.tsx" },
  { name: "auth-code-error", path: "/auth/auth-code-error", file: "app/auth/auth-code-error/page.tsx" },
  { name: "not-found", path: "/about/no-such-page", file: "app/not-found.tsx" },
];

/** Whether a pathname is one of the public routes (so the old app header stays off). */
export function usesSiteChrome(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.split("?")[0].replace(/\/$/, "") || "/";
  return PUBLIC_ROUTES.some((route) => {
    if (route.path.endsWith("/:first")) return path.startsWith(route.path.slice(0, -":first".length));
    return route.path === path;
  });
}
