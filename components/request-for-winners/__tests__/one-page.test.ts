import { readFileSync, readdirSync } from "fs";
import { join } from "path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { COPY, NEEDS } from "../one-page/copy";
import { ShiftHighPage } from "../one-page/ShiftHighPage";

jest.mock("@/components/shift/high/fonts", () => ({ highAnuphan: { variable: "" } }));
jest.mock("../RfwPaySheet", () => ({ RfwPaySheet: () => null }));

const DIR = join(__dirname, "../one-page");
const css = readFileSync(join(DIR, "page.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const source = readdirSync(DIR)
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync(join(DIR, f), "utf8"))
  .join("\n");

/** The page once lagged because of these (Big, 2026-12-17), and one patch did not fix it. */
describe("the one page stays light to scroll", () => {
  it.each([
    "backdrop-filter",
    "filter",
    "mask",
    "mask-image",
    "mix-blend-mode",
    "animation",
    "will-change",
    "box-shadow",
    "text-shadow",
    "background-attachment",
  ])("uses no %s", (property) => {
    expect(css).not.toMatch(new RegExp(`(^|[\\s;{-])${property}\\s*:`, "m"));
  });

  it("has no gradients, no fixed or sticky layers and no SVG filters", () => {
    expect(css).not.toMatch(/gradient\(|position:\s*(fixed|sticky)/);
    expect(source).not.toMatch(/<filter|Gradient|<canvas|requestAnimationFrame|"scroll"/);
  });
});

describe("the one page keeps every way in", () => {
  it.each(['"#pay"', '"#talk"', '"#apply"', '"#winners"', "/request-for-winners/parent", "RFW.lineUrl"])("links to %s", (href) => {
    expect(source).toContain(href);
  });

  it("keeps the button names the funnel already counts", () => {
    for (const name of ["final_parent", "final_line", "questions_talk"]) {
      expect(source).toContain(`data-rfw-cta="${name}"`);
    }
    // "hero" and "final" are WaysIn's `at`.
    for (const at of ["hero", "final"]) expect(source).toContain(`<WaysIn at="${at}" winnersFirst={winnersFirst} />`);
  });

  it("shows the free way in wherever it shows the paid button", () => {
    for (const winnersFirst of [false, true]) {
      const html = renderToStaticMarkup(createElement(ShiftHighPage, { winnersFirst }));
      const count = (text: string) => html.split(text).length - 1;
      expect(count('href="#pay"')).toBe(2);
      expect(count('href="#winners"')).toBe(2);
      // The main button (the filled one) is the free way in on the winners' address, the paid one on the other.
      const main = html.match(/<a [^>]*class="mainButton"[^>]*>/g) ?? [];
      expect(main).toHaveLength(2);
      for (const button of main) expect(button).toContain(winnersFirst ? 'href="#winners"' : 'href="#pay"');
    }
  });

  it("uses no em dashes and never types a price or a date into the copy", () => {
    const copy = JSON.stringify([COPY, NEEDS]);
    expect(copy).not.toMatch(/[—–]/);
    expect(copy).not.toMatch(/499|ม\.ค\.|ก\.พ\.|19:00/);
  });
});
