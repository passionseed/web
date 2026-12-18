/** @jest-environment node */
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { pageBeforeThai, SHARED_PAGES } from "./pasted-thai";

describe("pageBeforeThai", () => {
  it.each([
    ["/hackathon/join จบวันนี้", "/hackathon/join"],
    ["/radar/ผ", "/radar"],
    ["/faculty-radar/cs/ผู้สมัคร", "/faculty-radar/cs"],
    ["/shift-highสมัครเลย", "/shift-high"],
    ["/shift/3 รอบนี้", "/shift/3"],
    ["/hackathon/elemental/quiz/fireได้ธาตุนี้", "/hackathon/elemental/quiz/fire"],
    ["/shift-high (สมัคร", "/shift-high"],
    ["/request-for-winners​\nดูนี่/อันนี้ด้วย/radar", "/request-for-winners"],
    ["/ดูนี่", "/"],
  ])("%j goes to %s", (path, page) => {
    expect(pageBeforeThai(path)).toBe(page);
  });

  it("keeps a private link's whole token, even one that ends in - or _", () => {
    expect(pageBeforeThai("/hackathon/join/aB3_x-9_- ของลูก")).toBe("/hackathon/join/aB3_x-9_-");
    expect(pageBeforeThai("/request-for-winners/pay/Tok-en_1จ่ายตรงนี้")).toBe("/request-for-winners/pay/Tok-en_1");
  });

  it("leaves everything else alone", () => {
    expect(pageBeforeThai("/radar")).toBeNull();
    expect(pageBeforeThai("/radar/nothing-here")).toBeNull();
    expect(pageBeforeThai("/no-such-page ดูนี่")).toBeNull();
    expect(pageBeforeThai("/shift/bananaสมัคร")).toBeNull();
    expect(pageBeforeThai("/port/no-such-guide ดูนี่")).toBeNull();
    expect(pageBeforeThai("/hackathon/elemental/quiz/metalดูนี่")).toBeNull();
    expect(pageBeforeThai("/radar/unknown/unknownดูนี่")).toBeNull();
    // A community's address can be Thai.
    expect(pageBeforeThai("/communities/ชุมชนหุ่นยนต์")).toBeNull();
    expect(pageBeforeThai("//evil.example/ผ")).toBeNull();
  });

  it("never loops: what it returns has no Thai left to cut", () => {
    for (const page of SHARED_PAGES) {
      const target = pageBeforeThai(`${page.replaceAll("*", "abc")}/ผ`);
      expect(target).toBe(page.replaceAll("*", "abc"));
      expect(pageBeforeThai(target!)).toBeNull();
    }
  });
});

/** Every page and route handler in app/, as an address with "*" for each dynamic part. */
function appRoutes(dir: string, address = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (/^(page|route)\.tsx?$/.test(entry.name)) return [address || "/"];
    if (!entry.isDirectory()) return [];
    const part = entry.name.startsWith("(") ? "" : `/${entry.name.startsWith("[") ? "*" : entry.name}`;
    return appRoutes(join(dir, entry.name), address + part);
  });
}

it("lists only real pages", () => {
  const routes = appRoutes(join(process.cwd(), "app")).map((route) => new RegExp(`^${route.replaceAll("*", "[^/]+")}$`));
  // next.config.mjs sends /hackathon to the current edition.
  expect(SHARED_PAGES.filter((page) => page !== "/hackathon" && !routes.some((route) => route.test(page)))).toEqual([]);
});
