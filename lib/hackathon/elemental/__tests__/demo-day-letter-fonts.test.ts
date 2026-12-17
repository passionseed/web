/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

// The letter is drawn with the certificate's fonts, read from disk at runtime: every route that
// draws one must have them traced into its serverless bundle, or Vercel answers 500.
const CONFIG = readFileSync(join(process.cwd(), "next.config.mjs"), "utf8");

describe("Demo Day letter fonts are bundled", () => {
  it.each(["/api/hackathon/elemental/demo-day/**", "/api/admin/hackathon/demo-day/letter/**", "/hackathon/elemental/demo-day/test-letter"])("for %s", (route) => {
    const line = CONFIG.split("\n").find((l) => l.includes(`"${route}"`));
    expect(line).toBeDefined();
    expect(line).toContain("lib/shift-round/certificate/fonts/*.ttf");
    // The PassionSeed logo at the top of the letter.
    expect(line).toContain("lib/hackathon/elemental/letter-assets/*.png");
  });
});
