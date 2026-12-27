import { parseArgs } from "node:util";
import type { Page } from "playwright";
import { failure, launch, routes, visit } from "./lib";

async function inspect(page: Page) {
  return page.evaluate(() => {
    const headers = document.querySelectorAll("[data-site-header]").length;
    const footers = document.querySelectorAll("[data-site-footer]").length;
    const extraFooters = document.querySelectorAll("footer:not([data-site-footer])").length;
    const extraRoles = document.querySelectorAll(
      '[role~="banner"]:not([data-site-header]), [role~="contentinfo"]:not([data-site-footer])',
    ).length;
    const bars: string[] = [];
    for (const element of document.querySelectorAll("body *:not([data-site-header])")) {
      const { position } = getComputedStyle(element);
      if (position !== "fixed" && position !== "sticky") continue;
      const rect = element.getBoundingClientRect();
      if (
        rect.top > 1 ||
        rect.bottom <= 0 ||
        rect.height === 0 ||
        rect.right <= 0 ||
        rect.left >= innerWidth ||
        rect.width <= innerWidth / 2 ||
        // A full-screen backdrop (a star field behind the page) is not a bar.
        rect.height >= innerHeight / 2 ||
        !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      const label = element.id
        ? "#" + element.id
        : element.classList.length
        ? "." + element.classList[0]
        : "";
      bars.push(element.localName + label);
    }
    const ok = headers === 1 && footers === 1 && !extraFooters && !extraRoles && !bars.length;
    return {
      headers,
      footers,
      extraFooters,
      extraRoles,
      topBars: bars.join(", "),
      result: ok ? "PASS" : "FAIL",
    };
  });
}

async function main() {
  const { values } = parseArgs({ options: { only: { type: "string" } } });
  const selected = routes(values.only);
  const browser = await launch("chromium");
  const rows = [];
  try {
    for (const route of selected) {
      const { name } = route;
      try {
        const counts = await visit(browser, route, 2, inspect);
        if (counts.result !== "PASS") process.exitCode = 1;
        rows.push({ route: name, ...counts });
      } catch (error) {
        console.error(name, failure(error));
        rows.push({ route: name, result: "ERROR" });
      }
    }
  } finally {
    await browser.close();
  }
  console.table(rows);
}

main().catch((error) => console.error(failure(error)));
