import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import type { Browser, Page } from "playwright";
import { failure, launch, output, routes, viewport, visit } from "./lib";

type Tile = { name: string; path: string; first?: string; full?: string; error?: string };

async function capture(page: Page, path: string) {
  const options = { type: "jpeg", quality: 88, animations: "disabled" } as const;
  const first = await page.screenshot(options);
  const full = await page.screenshot({
    ...options,
    fullPage: true,
    clip: { x: 0, y: 0, width: viewport.width, height: 4000 },
  });
  return { path, first: first.toString("base64"), full: full.toString("base64") };
}

async function compose(browser: Browser, tiles: Tile[], kind: "first" | "full") {
  const file = kind === "first" ? "first-screens.png" : "contact-sheet.png";
  const columns = Math.min(4, tiles.length);
  const page = await browser.newPage();
  try {
    await page.setContent(`<!doctype html><style>
      body { margin: 0; padding: 18px; background: #101116; color: #fff;
        font: 600 16px system-ui; display: grid; gap: 18px;
        grid-template-columns: repeat(${columns}, minmax(0, 1fr)); }
      section { background: #1c1e26; overflow-wrap: anywhere; }
      header { padding: 12px; min-height: 54px; }
      small { display: block; margin-top: 5px; color: #b7c2d8; font: 12px/1.4 monospace; }
      img { display: block; width: 100%; }
      p { color: #ffafa6; padding: 12px; }
    </style><body></body>`);
    await page.evaluate(
      async (items) => {
        for (const { name, path, image, error } of items) {
          const tile = document.createElement("section");
          const label = document.createElement("header");
          label.textContent = name;
          const url = document.createElement("small");
          url.textContent = path;
          label.append(url);
          tile.append(label);
          if (image) {
            const img = new Image();
            img.src = "data:image/jpeg;base64," + image;
            tile.append(img);
          } else {
            const message = document.createElement("p");
            message.textContent = error ?? "Capture failed";
            tile.append(message);
          }
          document.body.append(tile);
        }
        // A capture the browser can't decode becomes a labelled error tile, not a failed sheet.
        await Promise.all(
          [...document.images].map((img) =>
            img.decode().catch(() => {
              const message = document.createElement("p");
              message.textContent = "Screenshot could not be decoded";
              img.replaceWith(message);
            }),
          ),
        );
      },
      tiles.map(({ name, path, error, ...images }) => ({ name, path, error, image: images[kind] })),
    );

    // Busy photographic pages compress less. Reduce tile width until the PNG fits.
    let width = kind === "first" ? 320 : 240;
    for (;;) {
      await page.setViewportSize({ width: columns * (width + 18) + 18, height: 400 });
      const png = await page.screenshot({ fullPage: true });
      if (png.length < 5_000_000 || width <= 100) {
        await writeFile(`${output}/${file}`, png);
        console.log(`${output}/${file} (${(png.length / 1e6).toFixed(2)} MB)`);
        break;
      }
      width = Math.floor(width * 0.85);
    }
  } finally {
    await page.close();
  }
}

async function main() {
  const { values } = parseArgs({ options: { only: { type: "string" } } });
  const selected = routes(values.only);
  const browser = await launch("chromium");
  try {
    const tiles: Tile[] = [];
    for (const route of selected) {
      try {
        tiles.push({ name: route.name, ...(await visit(browser, route, 2, capture)) });
      } catch (error) {
        const message = failure(error);
        console.error(route.name, message);
        tiles.push({ name: route.name, path: route.path, error: message });
      }
    }
    await mkdir(output, { recursive: true });
    await compose(browser, tiles, "full");
    await compose(browser, tiles, "first");
  } finally {
    await browser.close();
  }
}

main().catch((error) => console.error(failure(error)));
