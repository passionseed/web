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
  { name: "shift-0", path: "/shift/0", file: "app/shift/[round]/page.tsx" },
  { name: "shift-1", path: "/shift/1", file: "app/shift/[round]/page.tsx" },
  { name: "shift-2", path: "/shift/2", file: "app/shift/[round]/page.tsx" },
  { name: "shift-3", path: "/shift/3", file: "app/shift/[round]/page.tsx" },
  { name: "shift-apply", path: "/shift/apply", file: "app/shift/apply/page.tsx" },
  { name: "shift-next", path: "/shift/next", file: "app/shift/next/page.tsx" },
  { name: "shift-school", path: "/shift/school", file: "app/shift/school/page.tsx" },
  { name: "shift-alumni", path: "/shift/alumni", file: "app/shift/alumni/page.tsx" },
  { name: "shift-high-form", path: "/shift/high", file: "app/shift/high/page.tsx" },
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
  { name: "radar-skills", path: "/radar/skills", file: "app/radar/skills/page.tsx" },
  { name: "radar-keep", path: "/radar/keep", file: "app/radar/keep/page.tsx" },
  { name: "faculty-radar", path: "/faculty-radar", file: "app/faculty-radar/page.tsx" },
  { name: "faculty-cs", path: "/faculty-radar/cs", file: "app/faculty-radar/cs/page.tsx" },
  { name: "port", path: "/port", file: "app/port/page.tsx" },
  { name: "port-guide", path: "/port/choose-a-path", file: "app/port/[slug]/page.tsx" },
  { name: "plan", path: "/plan", file: "app/plan/page.tsx" },
  { name: "hackathon-past", path: "/hackathon/past", file: "app/hackathon/past/page.tsx" },
  { name: "hackathon-healthcare", path: "/hackathon/past/healthcare", file: "app/hackathon/past/healthcare/page.tsx" },
  { name: "login", path: "/login", file: "app/login/page.tsx" },
  { name: "forgot-password", path: "/forgot-password", file: "app/forgot-password/page.tsx" },
  { name: "reset-password", path: "/reset-password", file: "app/reset-password/page.tsx" },
  { name: "auth-code-error", path: "/auth/auth-code-error", file: "app/auth/auth-code-error/page.tsx" },
  { name: "not-found", path: "/about/no-such-page", file: "app/not-found.tsx" },
];

/**
 * Pages in the same look whose address comes from the database or a private
 * link, so the browser scripts can't open them from the list above. Exactly
 * one part after the section: /radar/<career> and its levels stay out.
 */
export const PUBLIC_RECORD_PATHS = [
  "/radar/skills/",
  "/radar/territory/",
  "/faculty-radar/cs/",
  "/port/",
  "/plan/",
] as const;

/** Whether a pathname is one of the public routes (so the old app header stays off). */
export function usesSiteChrome(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const path = pathname.split("?")[0].replace(/\/$/, "") || "/";
  if (PUBLIC_RECORD_PATHS.some((base) => path.startsWith(base) && !path.slice(base.length).includes("/"))) return true;
  return PUBLIC_ROUTES.some((route) => {
    if (route.path.endsWith("/:first")) return path.startsWith(route.path.slice(0, -":first".length));
    return route.path === path;
  });
}
