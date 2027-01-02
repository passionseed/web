import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { STEPS } from "../guideSteps";

const root = process.cwd();
const SCREENS = [
  "components/shift/high/team/TeamView.tsx",
  "components/shift/high/team/TeamControls.tsx",
  "components/shift/high/team/CreateTeamForm.tsx",
  "components/shift/high/team/JoinTeamButton.tsx",
  "components/shift/high/team/DangerToggle.tsx",
  "components/whiteboard/shift/TeamAnswerBar.tsx",
];

describe("SHIFT High orientation guide", () => {
  const screens = SCREENS.map((file) => readFileSync(path.join(root, file), "utf8")).join("\n");
  const buttons = STEPS.flatMap((step) => step.todo.flatMap((line) => line.split("**").filter((_, i) => i % 2)));

  // Fails when a screen renames a button, so the guide (and its picture) gets updated with it.
  it.each([...new Set(buttons)])("names a button that is on the real screens: %s", (label) => {
    expect(screens).toContain(label);
  });

  it("has every picture it shows", () => {
    for (const shot of STEPS.flatMap((step) => step.shots)) expect(existsSync(path.join(root, "public", shot.file))).toBe(true);
  });

  it("gives every step a link to the real page and help when stuck", () => {
    for (const step of STEPS) {
      expect(step.button.href).toMatch(/^https:\/\/www\.passionseed\.org\/shift-high\//);
      expect(step.stuck.length).toBeGreaterThan(0);
    }
  });
});
