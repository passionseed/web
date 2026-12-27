import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import { ParentSignPanel } from "../ParentSignPanel";

// jsdom has no canvas; the pad only needs the element's size and pointer events.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    clearRect: jest.fn(), beginPath: jest.fn(), moveTo: jest.fn(), lineTo: jest.fn(), stroke: jest.fn(),
    setTransform: jest.fn(), lineCap: "", lineJoin: "", lineWidth: 0, strokeStyle: "",
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 200, right: 600, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });
  HTMLElement.prototype.setPointerCapture = jest.fn();
  // jsdom has no PointerEvent: without one, fireEvent's pointer events carry no clientX/clientY.
  if (typeof window.PointerEvent === "undefined") {
    class PointerEventStub extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    }
    (window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = PointerEventStub;
  }
});

// A clock that moves 12 ms per reading, so a drawn stroke takes as long as a hand would.
function clock() {
  let t = 0;
  return () => (t += 12);
}

type OnSign = ComponentProps<typeof ParentSignPanel>["onSign"];

function panel(onSign = jest.fn<ReturnType<OnSign>, Parameters<OnSign>>(async () => ({ ok: true as const }))) {
  render(<ParentSignPanel studentName="เด็กเอ ทดสอบ" teamName="เมนิเฟส" onSign={onSign} clock={clock()} />);
  return onSign;
}

function draw(canvas: HTMLElement, y: number) {
  fireEvent.pointerDown(canvas, { clientX: 50, clientY: y, pointerId: 1 });
  for (let i = 1; i < 40; i++) fireEvent.pointerMove(canvas, { clientX: 50 + i * 5, clientY: y + (i % 7), pointerId: 1 });
  fireEvent.pointerUp(canvas, { pointerId: 1 });
}

describe("ParentSignPanel: a full consent document, signed by hand", () => {
  it("is an official document with the PassionSeed logo", () => {
    panel();
    expect(screen.getByRole("heading", { name: "หนังสือให้ความยินยอมของผู้ปกครอง" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "PassionSeed" })).toBeInTheDocument();
    expect(screen.getByText(/ได้อ่านและทำความเข้าใจข้อความในหนังสือฉบับนี้โดยตลอดแล้ว/)).toBeInTheDocument();
  });

  it("shows the whole agreement, not just a photo tick: the day, travel, care, health, photos and personal data", () => {
    panel();
    for (const heading of [/รายละเอียดงาน/, /การเดินทาง/, /การดูแลนักเรียน/, /สุขภาพและเหตุฉุกเฉิน/, /การถ่ายภาพและวิดีโอ/, /ข้อมูลส่วนบุคคล/, /การถอนความยินยอม/]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
    expect(screen.getAllByText(/เด็กเอ ทดสอบ/).length).toBeGreaterThan(0);
  });
});

describe("ParentSignPanel: consent is a signature drawn by hand", () => {
  it("has no file upload and no consent tick that stands in for the signature", () => {
    panel();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    // The only checkbox is the photo choice, never pre-ticked.
    const boxes = document.querySelectorAll('input[type="checkbox"]');
    expect(boxes).toHaveLength(1);
    expect((boxes[0] as HTMLInputElement).checked).toBe(false);
  });

  it("keeps the confirm button off until the parent's name, relationship and a real signature are there", () => {
    panel();
    const button = screen.getByRole("button", { name: /ยืนยันลายเซ็น/ });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/ชื่อ-นามสกุลผู้ปกครอง/), { target: { value: "สมศรี ทดสอบ" } });
    fireEvent.change(screen.getByLabelText(/ความสัมพันธ์กับนักเรียน/), { target: { value: "แม่" } });
    fireEvent.change(screen.getByLabelText(/เบอร์โทรผู้ปกครอง/), { target: { value: "081-234-5678" } });
    expect(button).toBeDisabled();
    const canvas = screen.getByLabelText(/ช่องเซ็นชื่อ/);
    draw(canvas, 80);
    draw(canvas, 130);
    expect(button).toBeEnabled();
  });

  it("sends the strokes, never an image", async () => {
    const onSign = panel();
    fireEvent.change(screen.getByLabelText(/ชื่อ-นามสกุลผู้ปกครอง/), { target: { value: "สมศรี ทดสอบ" } });
    fireEvent.change(screen.getByLabelText(/ความสัมพันธ์กับนักเรียน/), { target: { value: "แม่" } });
    fireEvent.change(screen.getByLabelText(/เบอร์โทรผู้ปกครอง/), { target: { value: "081-234-5678" } });
    const canvas = screen.getByLabelText(/ช่องเซ็นชื่อ/);
    draw(canvas, 80);
    draw(canvas, 130);
    fireEvent.click(screen.getByRole("button", { name: /ยืนยันลายเซ็น/ }));
    await screen.findByText(/บันทึกลายเซ็นแล้ว/);
    const sent = onSign.mock.calls[0][0];
    expect(sent).toMatchObject({ parentName: "สมศรี ทดสอบ", relationship: "แม่", parentPhone: "081-234-5678", photoOk: false });
    expect(Array.isArray(sent.strokes)).toBe(true);
    expect(sent.strokes).toHaveLength(2);
    expect(JSON.stringify(sent)).not.toContain("data:image");
  });

  it("clears the pad", () => {
    panel();
    fireEvent.change(screen.getByLabelText(/ชื่อ-นามสกุลผู้ปกครอง/), { target: { value: "สมศรี" } });
    fireEvent.change(screen.getByLabelText(/ความสัมพันธ์กับนักเรียน/), { target: { value: "แม่" } });
    fireEvent.change(screen.getByLabelText(/เบอร์โทรผู้ปกครอง/), { target: { value: "081-234-5678" } });
    const canvas = screen.getByLabelText(/ช่องเซ็นชื่อ/);
    draw(canvas, 80);
    draw(canvas, 130);
    fireEvent.click(screen.getByRole("button", { name: "ล้าง" }));
    expect(screen.getByRole("button", { name: /ยืนยันลายเซ็น/ })).toBeDisabled();
  });

  it("still counts a stroke that runs off the pad edge (a finger slipping off on a phone)", () => {
    panel();
    fireEvent.change(screen.getByLabelText(/ชื่อ-นามสกุลผู้ปกครอง/), { target: { value: "สมศรี" } });
    fireEvent.change(screen.getByLabelText(/ความสัมพันธ์กับนักเรียน/), { target: { value: "แม่" } });
    fireEvent.change(screen.getByLabelText(/เบอร์โทรผู้ปกครอง/), { target: { value: "081-234-5678" } });
    const canvas = screen.getByLabelText(/ช่องเซ็นชื่อ/);
    draw(canvas, 80);
    fireEvent.pointerDown(canvas, { clientX: 50, clientY: 130, pointerId: 1 });
    for (let i = 1; i < 40; i++) fireEvent.pointerMove(canvas, { clientX: 50 + i * 20, clientY: 130 + i, pointerId: 1 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    expect(screen.getByRole("button", { name: /ยืนยันลายเซ็น/ })).toBeEnabled();
  });

  it("says why when the ink is too little, instead of a silent grey button", () => {
    panel();
    const canvas = screen.getByLabelText(/ช่องเซ็นชื่อ/);
    fireEvent.pointerDown(canvas, { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 101, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });
    expect(screen.getByText(/ลายเซ็นสั้นไป/)).toBeInTheDocument();
  });
});
