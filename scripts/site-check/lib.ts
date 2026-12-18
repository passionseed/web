import { chromium, webkit, type Browser, type Page } from "playwright";
import { PUBLIC_ROUTES, type PublicRoute } from "../../lib/site/public-routes";

export type Engine = "chromium" | "webkit";
export const baseURL = process.env.BASE_URL || "http://localhost:3000";
export const output = "output/site-check";
export const viewport = { width: 390, height: 844 };

export function routes(only?: string) {
  if (only === undefined) return PUBLIC_ROUTES;
  const names = new Set(only.split(",").map((name) => name.trim()));
  const selected = PUBLIC_ROUTES.filter(({ name }) => names.delete(name));
  if (names.size) throw Error("Unknown --only route(s) " + [...names].join(", "));
  return selected;
}

export function launch(engine: Engine) {
  return engine === "webkit"
    ? webkit.launch()
    : chromium.launch({
        args: [
          "--disable-backgrounding-occluded-windows",
          "--disable-renderer-backgrounding",
          "--disable-background-timer-throttling",
          // SITE_CHECK_GPU=1 draws WebGL on this machine's GPU, as a phone
          // would. Without it headless Chromium uses SwiftShader, which draws
          // on the throttled CPU and fails any live 3D scene.
          ...(process.env.SITE_CHECK_GPU === "1" ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] : []),
        ],
      });
}

async function load(page: Page, path: string, allow404 = false) {
  const response = await page.goto(path, { waitUntil: "load", timeout: 120_000 });
  if (!response?.ok() && !(allow404 && response?.status() === 404)) {
    throw Error(`${path} returned HTTP ${response?.status() ?? "no response"}`);
  }
  await page.waitForTimeout(3500);
  const error = await page.evaluate(() => {
    const text = document.body.innerText;
    return document.documentElement.id === "__next_error__" ||
      document
        .querySelector("nextjs-portal")
        ?.shadowRoot?.querySelector("[data-nextjs-dialog-overlay]") ||
      /Application error: a (client|server)-side exception|This page could not be found\.|Something went wrong!?\s+(We encountered an unexpected error|An error occurred while rendering)/i.test(
        text,
      )
      ? text.slice(0, 130).replace(/\s+/g, " ") || "Next.js error overlay"
      : null;
  });
  if (error) throw Error(`Next.js error page at ${path}: ${error}`);
  if (new URL(page.url()).origin !== new URL(baseURL).origin) {
    throw Error(`Unexpected redirect from ${path} to ${new URL(page.url()).origin}`);
  }
}

// CSII previews have no database, so the gallery can't list projects there.
// SITE_CHECK_GALLERY=demo checks the same components on the gallery's
// sample-data pages (/hackathon/elemental/gallery/demo) instead.
const GALLERY = "/hackathon/elemental/gallery";
const galleryBase = process.env.SITE_CHECK_GALLERY === "demo" ? `${GALLERY}/demo` : GALLERY;

function routePath(path: string) {
  return path === GALLERY ? galleryBase : path;
}

async function firstProject(page: Page) {
  await load(page, galleryBase);
  const prefix = `${galleryBase}/`;
  const path = await page.locator(`a[href^="${prefix}"]`).evaluateAll(
    (links, prefix) =>
      links
        .map((link) => (link as HTMLAnchorElement).pathname)
        .find((path) => path.startsWith(prefix) && /^[^/]+\/?$/.test(path.slice(prefix.length))),
    prefix,
  );
  if (!path) throw Error(`No project link found in ${galleryBase}`);
  return path;
}

// Each sample starts with fresh storage and no other active tabs.
export async function visit<T>(
  browser: Browser,
  route: PublicRoute,
  deviceScaleFactor: number,
  measure: (page: Page, path: string) => Promise<T>,
): Promise<T> {
  const page = await browser.newPage({
    baseURL,
    viewport,
    deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
  });
  try {
    const path = route.path.includes(":first") ? await firstProject(page) : routePath(route.path);
    await load(page, path, route.file === "app/not-found.tsx");
    return await measure(page, path);
  } finally {
    await page.close();
  }
}

export function failure(error: unknown) {
  process.exitCode = 1;
  return error instanceof Error ? error.message.split("\n")[0] : String(error);
}
