import { readFileSync } from "fs";
import { join } from "path";

import { SITE_COLOR, SITE_CSS_VARS, siteVar } from "../tokens";

const css = readFileSync(join(__dirname, "..", "site.css"), "utf8");

describe("site tokens", () => {
  it.each(Object.entries(SITE_COLOR))("site.css sets %s to the same value as tokens.ts", (key, value) => {
    const name = SITE_CSS_VARS[key as keyof typeof SITE_COLOR];
    const match = css.match(new RegExp(`${name}:\\s*([^;]+);`));
    expect(match?.[1].trim()).toBe(value);
  });

  it("points inline styles at the CSS variable", () => {
    expect(siteVar("amberHover")).toBe("var(--site-amber-hover)");
  });
});
