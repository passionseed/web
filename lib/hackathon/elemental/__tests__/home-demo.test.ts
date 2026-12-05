import { demoHome, demoNow } from "../home-demo";
import { homeFacts } from "../home-facts";
import { homePhase, nextStep } from "../home-phase";

const stepFor = (q: Record<string, string>) => {
  const now = demoNow(q);
  return { phase: homePhase(now), step: nextStep(homePhase(now), homeFacts(demoHome(q), now), now).kind };
};

describe("home demo states land where they say", () => {
  it.each([
    [{ phase: "before", step: "discord" }, "before", "save-the-date"],
    [{ phase: "before", step: "team" }, "before", "team"],
    [{ phase: "before", step: "name" }, "before", "name"],
    [{ phase: "before" }, "before", "save-the-date"],
    [{ phase: "opening" }, "opening", "opening"],
    [{ phase: "workshops" }, "workshops", "workshop"],
    [{ phase: "workshops", live: "1" }, "workshops", "workshop"],
    [{ phase: "build" }, "build", "build"],
    [{ phase: "build", island: "1" }, "build", "island"],
    [{ phase: "handin", step: "consent" }, "handin", "consent"],
    [{ phase: "handin" }, "handin", "hand-in"],
    [{ phase: "handin", step: "done" }, "handin", "hand-in"],
    [{ phase: "after" }, "after", "judging"],
    [{ phase: "after", step: "demo" }, "after", "demo-day"],
  ])("%j", (q, phase, step) => {
    expect(stepFor(q as Record<string, string>)).toEqual({ phase, step });
  });
});
