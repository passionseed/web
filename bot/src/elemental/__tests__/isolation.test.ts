/**
 * @jest-environment node
 */
import fs from "node:fs";
import path from "node:path";

/**
 * Elemental runs inside the live SHIFT bot. It must not change how the process
 * dies: a rejection nobody handled still ends the process (Docker restarts it),
 * exactly as with SHIFT alone. So the elemental module catches its own errors,
 * and nobody installs a process-wide handler that would hide SHIFT's.
 */

const BOT_SRC = path.join(__dirname, "..", "..");

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sources(full);
    return entry.name.endsWith(".ts") ? [full] : [];
  });
}

describe("elemental never changes how the shared bot crashes", () => {
  test("bot/src/index.ts installs no unhandledRejection or uncaughtException handler", () => {
    const text = fs.readFileSync(path.join(BOT_SRC, "index.ts"), "utf8");
    expect(text).not.toMatch(/process\.on\(\s*["'](unhandledRejection|uncaughtException)["']/);
  });

  test("nothing in bot/src/elemental listens on process", () => {
    const files = sources(path.join(BOT_SRC, "elemental"));
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((file) => /\bprocess\.(on|once|addListener|prependListener)\(/.test(fs.readFileSync(file, "utf8")));
    expect(offenders.map((f) => path.relative(BOT_SRC, f))).toEqual([]);
  });

  test("timers that nobody awaits catch their own rejections", () => {
    const bell = fs.readFileSync(path.join(BOT_SRC, "elemental", "features", "bell.ts"), "utf8");
    expect(bell).toMatch(/retryDue\(\)\s*\.catch\(/);
    const tester = fs.readFileSync(path.join(BOT_SRC, "elemental", "features", "tester.ts"), "utf8");
    expect(tester).toMatch(/sweepCanvas\(rt\)\s*\.catch\(/);
    const index = fs.readFileSync(path.join(BOT_SRC, "elemental", "index.ts"), "utf8");
    expect(index).toMatch(/handleElementalInteraction\(rt, i\)\.catch\(/);
  });
});
