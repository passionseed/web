import { act, fireEvent, render, screen } from "@testing-library/react";

import { ShiftApplyForm } from "@/components/shift/ShiftApplyForm";
import { SHIFT_COHORT_4 } from "@/lib/content/shift-cohort";
import type { ShiftApplicationInput } from "@/lib/shift/application";

import { ApplyStage, BeforeApply } from "./ApplyStage";
import { clearSubmittedApplication, saveSubmittedApplication } from "./useApplyDraft";

const values = {
  nickname: "ทดสอบ",
  fullName: "ทดสอบ ระบบ",
  birthDate: "2009-05-01",
  parentEmail: "parent@example.com",
  igHandle: "test_only",
  problem: "ทดสอบ",
} as ShiftApplicationInput;

beforeEach(() => {
  window.scrollTo = jest.fn();
  clearSubmittedApplication();
});

function renderPage() {
  render(
    <ApplyStage>
      <BeforeApply><p>poster and price</p></BeforeApply>
      <ShiftApplyForm cohort={SHIFT_COHORT_4} />
    </ApplyStage>,
  );
}

test("before applying, the poster shows and the payment QR does not", () => {
  renderPage();
  expect(screen.getByText("poster and price")).toBeInTheDocument();
  expect(screen.queryByAltText(/QR พร้อมเพย์/)).not.toBeInTheDocument();
});

test("after applying, only paying comes first and Discord follows, without the poster", () => {
  saveSubmittedApplication({ round: 4, values, joinUrl: null });
  renderPage();

  expect(screen.queryByText("poster and price")).not.toBeInTheDocument();
  const qr = screen.getByAltText(/QR พร้อมเพย์/);
  const line = screen.getByRole("link", { name: /ส่งสลิปทาง LINE/ });
  const discord = screen.getByRole("heading", { name: /Discord/ });
  expect(qr.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(line.compareDocumentPosition(discord) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // The parent's emailed consent is still needed under 20.
  expect(screen.getByText(/parent@example.com/)).toBeInTheDocument();
});

test("applying for someone else brings the poster and a blank form back", () => {
  saveSubmittedApplication({ round: 4, values, joinUrl: null });
  renderPage();
  act(() => { fireEvent.click(screen.getByRole("button", { name: "สมัครให้อีกคน" })); });
  expect(screen.getByText("poster and price")).toBeInTheDocument();
  expect(screen.getByPlaceholderText("ชื่อเล่น")).toHaveValue("");
});
