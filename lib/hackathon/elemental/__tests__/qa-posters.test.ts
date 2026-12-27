/** @jest-environment node */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { normalizeQaPosterPath } from "@/lib/elemental/core/qa";

import { QA_POSTER_ORGS, qaPosterPath } from "../qa-posters";

const ROOT = join(__dirname, "../../../..");

describe("owner Q&A poster sheets", () => {
  it("lists only orgs whose sheet is published, and the bot's parser accepts each path", () => {
    for (const org of QA_POSTER_ORGS) {
      const path = qaPosterPath(org);
      expect(path).toBe(`/hackathon/poster/elemental/qa/sheets/qa-${org}.webp`);
      expect(existsSync(join(ROOT, "public", path as string))).toBe(true);
      expect(normalizeQaPosterPath(path)).toBe(path);
    }
    expect(qaPosterPath("no-such-org")).toBeNull();
  });

  it("lists every session on the poster page", () => {
    const source = readFileSync(join(ROOT, "components/hackathon/poster/elemental/qa/ElementalQaPoster.tsx"), "utf8");
    const block = source.slice(source.indexOf("export const QA_SESSIONS"));
    const orgs = [...block.slice(0, block.indexOf("];")).matchAll(/\borg: "([a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(orgs.length).toBeGreaterThan(0);
    expect([...QA_POSTER_ORGS].sort()).toEqual([...orgs].sort());
  });

  it("the bot's parser refuses anything but a plain path under /hackathon/poster/", () => {
    for (const bad of ["https://evil.test/x.webp", "//evil.test/x.webp", "/hackathon/poster/../x.webp", "/hackathon/poster/x.svg", "/api/x.webp", 42, null]) {
      expect(normalizeQaPosterPath(bad)).toBeNull();
    }
  });
});
