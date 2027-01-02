import { act, fireEvent, render, screen } from "@testing-library/react";

import { saveGrade } from "@/app/me/actions";
import { stageFromGrade } from "@/lib/onboarding/derive";
import type { CollectedData } from "@/types/onboarding";

import { AssessmentWizardPhase } from "../assessment-wizard";

jest.mock("@/app/me/actions", () => ({ saveGrade: jest.fn() }));
const save = saveGrade as jest.Mock;
const tap = (name: RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() => jest.useFakeTimers({ now: new Date("2027-01-02T12:00:00+07:00") }));
afterEach(() => jest.useRealTimers());

function setup(data: CollectedData = {}) {
  const advance = jest.fn();
  render(<AssessmentWizardPhase data={{ language: "th", ...data }} advance={advance} goBack={jest.fn()} />);
  return advance;
}
async function answerTheRest() {
  for (const name of [/ยังไม่รู้เลย/, /ไม่รู้จะเลือกอะไร/, /ยังมั่วอยู่/, /แค่เปิดดู/]) await tap(name);
}

test("the grade is asked first, saved, and turned into the stage the results use", async () => {
  save.mockResolvedValue({ ok: true });
  const advance = setup();
  expect(screen.getByRole("heading", { name: "ตอนนี้อยู่ชั้นไหน" })).toBeInTheDocument();
  await tap(/ม\.5/);
  expect(save).toHaveBeenCalledWith("m5");
  await answerTheRest();
  expect(advance).toHaveBeenCalledWith("results", expect.objectContaining({ stage: "choosing", user_type: "lost" }));
  // The grade itself stays out of the onboarding answers.
  expect(advance.mock.calls[0][1]).not.toHaveProperty("grade");
});

test("resuming with an old stage works, and the new answer replaces it", async () => {
  save.mockResolvedValue({ ok: true });
  const advance = setup({ stage: "urgent", target_clarity: "none" });
  await tap(/ม\.4/);
  await answerTheRest();
  expect(advance).toHaveBeenCalledWith("results", expect.objectContaining({ stage: "exploring" }));
});

test("a failed save says so; they can try again or carry on", async () => {
  save.mockResolvedValue({ ok: false });
  const advance = setup();
  await tap(/ม\.6/);
  expect(screen.getByRole("alert")).toHaveTextContent("ยังบันทึกชั้นที่เลือกไม่ได้");
  await tap(/ลองอีกครั้ง/);
  expect(save).toHaveBeenCalledTimes(2);
  await tap(/ไปต่อก่อน/);
  await answerTheRest();
  expect(advance).toHaveBeenCalledWith("results", expect.objectContaining({ stage: "urgent" }));
});

test("the stage follows the grade and the time of year", () => {
  expect(stageFromGrade("m4", "2027-01-02")).toBe("exploring");
  expect(stageFromGrade("m5", "2027-01-02")).toBe("choosing");
  expect(stageFromGrade("m6", "2027-05-15")).toBe("urgent");
  expect(stageFromGrade("m6", "2027-05-16")).toBe("applying_soon");
  expect(stageFromGrade("m6", "2026-12-31")).toBe("applying_soon");
  expect(stageFromGrade("other", "2027-01-02")).toBe("exploring");
});
