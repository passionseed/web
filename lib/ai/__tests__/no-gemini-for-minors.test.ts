/** @jest-environment node */

/**
 * Gemini's API terms forbid users under 18
 * (https://ai.google.dev/gemini-api/terms), and most PassionSeed users are
 * high school students. These checks keep student text away from Gemini.
 */
import fs from "fs";
import path from "path";
import { getModel } from "@/lib/ai/modelRegistry";
import { selectModelForUser } from "@/lib/ai/modelSelector";

const ROOT = path.resolve(__dirname, "../../..");
const APP_DIRS = ["app", "lib", "components"];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "__tests__") continue;
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function providerOf(model: unknown): string {
  return String((model as { provider?: string }).provider ?? "");
}

describe("no student text goes to Gemini", () => {
  it.each([
    "gemini-3-flash-preview",
    "gemini-2.5-flash",
    "google/gemini-2.5-flash",
    "gemini-flash-lite-latest",
    "models/gemini-2.5-flash",
    "gemini-flash-latest",
    undefined,
    "some-unknown-model",
  ])("getModel(%p) is served by Anthropic, not Google", (name) => {
    const provider = providerOf(getModel(name));
    expect(provider).toMatch(/^anthropic/);
  });

  it("the A/B model selector never assigns a Gemini model", () => {
    for (let i = 0; i < 500; i++) {
      expect(selectModelForUser(`user-${i}`)).not.toMatch(/gemini/i);
    }
  });

  it("no app code imports the Google AI SDKs", () => {
    const offenders = APP_DIRS.flatMap((d) => sourceFiles(path.join(ROOT, d)))
      .filter((file) => !file.endsWith(path.join("lib", "embeddings", "gemini.ts")))
      .filter((file) =>
        /from\s+["'](@ai-sdk\/google|@google\/genai)["']/.test(fs.readFileSync(file, "utf8"))
      )
      .map((file) => path.relative(ROOT, file));
    // The old grader is turned off by a flag; see the next test.
    expect(offenders).toEqual(["app/api/admin/hackathon/grade/route.ts"]);
  });

  it("the remaining Gemini callers are switched off", () => {
    const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
    expect(read("app/api/admin/hackathon/grade/route.ts")).toMatch(
      /const GEMINI_GRADER_ENABLED = false;/
    );
    expect(read("lib/embeddings/gemini.ts")).toMatch(/GEMINI_EMBEDDINGS_ENABLED = false;/);
    expect(read("supabase/functions/portfolio-fit/index.ts")).toMatch(
      /PORTFOLIO_FIT_ENABLED: boolean = false;/
    );
  });
});
