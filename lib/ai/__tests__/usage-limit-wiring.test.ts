/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

/**
 * Every signed-in entry point that spends money on an AI provider checks the
 * per-user hourly cap right after it identifies the caller.
 */
const ENTRY_POINTS: Array<[file: string, feature: string, calls: number]> = [
  ["app/actions/advisor-actions.ts", "direction-finder", 7],
  ["app/api/onboarding/chat/route.ts", "onboarding-chat", 1],
  ["app/api/pathlab/ai-chat/[activityId]/route.ts", "pathlab-chat", 1],
  ["app/api/map/assessments/[assessmentId]/ai-chat/route.ts", "assessment-chat", 1],
  ["app/api/direction/enqueue/route.ts", "direction-job", 1],
  ["lib/ai/north-star-enhancer.ts", "north-star", 2],
];

describe.each(ENTRY_POINTS)("%s", (file, feature, calls) => {
  const source = readFileSync(join(process.cwd(), file), "utf8");

  it(`checks the ${feature} cap ${calls} time(s)`, () => {
    const pattern = new RegExp(`allowAiCall\\([^)]*["']${feature}["']\\)`, "g");
    expect(source.match(pattern) ?? []).toHaveLength(calls);
  });
});

test("the pathlab chat only caps the POST that calls the model, not the history GET", () => {
  const source = readFileSync(
    join(process.cwd(), "app/api/pathlab/ai-chat/[activityId]/route.ts"),
    "utf8",
  );
  const get = source.slice(source.indexOf("export async function GET"));
  expect(get).not.toContain("allowAiCall");
});
