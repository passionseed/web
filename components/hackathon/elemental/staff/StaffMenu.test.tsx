/** @jest-environment node */

import { renderToStaticMarkup } from "react-dom/server";

import { STAFF_MENU, StaffMenu, type StaffMenuKey } from "./StaffMenu";

const HREFS: Record<StaffMenuKey, string> = {
  dashboard: "/hackathon/mentor/dashboard",
  teams: "/hackathon/elemental/teams",
  boards: "/hackathon/elemental/team-boards",
  profile: "/hackathon/mentor/profile",
};

const linked = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);

describe("the mentor and staff menu", () => {
  it("links the four pages, in order", () => {
    expect(STAFF_MENU.map((m) => m.href)).toEqual([HREFS.dashboard, HREFS.teams, HREFS.boards, HREFS.profile]);
    expect(linked(renderToStaticMarkup(<StaffMenu />))).toEqual(Object.values(HREFS));
  });

  it("marks the current page and does not link to it", () => {
    for (const m of STAFF_MENU) {
      const html = renderToStaticMarkup(<StaffMenu current={m.key} />);
      expect(linked(html)).toEqual(Object.values(HREFS).filter((h) => h !== m.href));
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toMatch(new RegExp(`<span aria-current="page"[^>]*>${m.label}</span>`));
    }
  });

  it("marks nothing on a page that is none of the four", () => {
    expect(renderToStaticMarkup(<StaffMenu />)).not.toContain("aria-current");
  });

  it("wraps instead of scrolling sideways", () => {
    const html = renderToStaticMarkup(<StaffMenu />);
    expect(html).toContain("flex-wrap");
    expect(html).not.toContain("overflow-x");
  });
});
