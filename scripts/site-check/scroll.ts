import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import type { Page } from "playwright";
import { baseURL, failure, launch, output, routes, visit, type Engine } from "./lib";

async function fling(page: Page, engine: Engine) {
  if (engine === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  return page.evaluate(async () => {
    const distance = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const duration = distance / 6; // 6000 CSS pixels per second
    const deltas: number[] = [];
    window.scrollTo({ top: 0, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    let last = await new Promise<number>(requestAnimationFrame);
    for (const [from, to] of [
      [0, distance],
      [distance, 0],
      [0, distance],
    ]) {
      const start = last;
      for (;;) {
        const now = await new Promise<number>(requestAnimationFrame);
        deltas.push(now - last);
        last = now;
        const progress = duration ? Math.min(1, (now - start) / duration) : 1;
        window.scrollTo({ top: from + (to - from) * progress, behavior: "instant" });
        if (progress >= 1) break;
      }
    }
    deltas.sort((a, b) => a - b);
    return {
      distance,
      frames: deltas.length,
      p95: +deltas[Math.floor(deltas.length * 0.95)].toFixed(1),
      worst: +deltas[deltas.length - 1].toFixed(1),
      over50: deltas.filter((delta) => delta > 50).length,
    };
  });
}

function median(samples: number[]) {
  const sorted = samples.sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

async function main() {
  const { values } = parseArgs({
    options: {
      only: { type: "string" },
      engine: { type: "string", default: "both" },
      runs: { type: "string", default: "3" },
    },
  });
  const runs = Number(values.runs);
  if (!Number.isSafeInteger(runs) || runs < 1) throw Error("--runs requires a positive integer");
  const selected = routes(values.only);
  const engines: Engine[] = ["chromium", "webkit"];
  const requested = engines.filter(
    (engine) => values.engine === "both" || engine === values.engine,
  );
  if (!requested.length) throw Error("--engine requires chromium, webkit or both");

  const results = [];
  for (const engine of requested) {
    const browser = await launch(engine);
    try {
      for (const route of selected) {
        const samples = [];
        try {
          for (let i = 0; i < runs; i++) {
            samples.push(await visit(browser, route, 3, (page) => fling(page, engine)));
          }
          const p95 = median(samples.map((s) => s.p95));
          const worst = median(samples.map((s) => s.worst));
          const over50 = samples.reduce((sum, s) => sum + s.over50, 0);
          const passed = p95 <= 20 && worst <= 50;
          if (!passed) process.exitCode = 1;
          results.push({
            route: route.name,
            engine,
            p95,
            worst,
            over50,
            result: passed ? "PASS" : "FAIL",
            samples,
          });
        } catch (error) {
          results.push({ route: route.name, engine, result: failure(error), samples });
        }
      }
    } finally {
      await browser.close();
    }
  }
  console.table(results, ["route", "engine", "p95", "worst", "over50", "result"]);
  await mkdir(output, { recursive: true });
  await writeFile(
    `${output}/scroll.json`,
    JSON.stringify({ baseURL, runs, results }, null, 2) + "\n",
  );
}

main().catch((error) => console.error(failure(error)));
