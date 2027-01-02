import { act, fireEvent, render, screen } from "@testing-library/react";

import { saveGrade } from "@/app/me/actions";

import { GradePicker } from "../GradePicker";

jest.mock("@/app/me/actions", () => ({ saveGrade: jest.fn() }));
const save = saveGrade as jest.Mock;
const tap = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

test("one tap saves, and the grades fold away behind a change button", async () => {
  save.mockResolvedValue({ ok: true });
  const { rerender } = render(<GradePicker grade={null} answered={false} />);
  await tap("ม.5");
  expect(save).toHaveBeenCalledWith("m5");
  rerender(<GradePicker grade="m5" answered />);
  const change = screen.getByRole("button", { name: "ม.5 · เปลี่ยนชั้น" });
  expect(change).toHaveAttribute("aria-expanded", "false");
  expect(change).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("บันทึกแล้ว");
  await tap("ม.5 · เปลี่ยนชั้น");
  expect(change).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("button", { name: "ม.5" })).toHaveAttribute("aria-pressed", "true");
});

test("a failed save says so and tries the same grade again", async () => {
  save.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: true });
  render(<GradePicker grade={null} answered={false} />);
  await tap("ม.6");
  expect(screen.getByRole("alert")).toHaveTextContent("ยังบันทึกชั้นที่เลือกไม่ได้");
  await tap("ลองอีกครั้ง");
  expect(save.mock.calls).toEqual([["m6"], ["m6"]]);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("on the demo page the grades are links and nothing can be saved", () => {
  render(<GradePicker grade="m4" answered={false} demoLinks={{ m4: "/a", m5: "/b", m6: "/c", other: "/d" }} />);
  expect(screen.getByRole("link", { name: "ม.5" })).toHaveAttribute("href", "/b");
  expect(screen.getByRole("link", { name: "ม.4" })).toHaveAttribute("aria-current", "true");
  expect(screen.queryByRole("button", { name: "ม.5" })).not.toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
});
