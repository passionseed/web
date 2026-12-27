import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { RsvpForm, type RsvpActions, type RsvpInitial } from "../RsvpForm";

const initial: RsvpInitial = {
  attending: null,
  parentSigned: null,
  letterWanted: false,
  letterSchool: "",
  letterFullNameTh: "",
  guests: [],
  letter: null,
};

function actions(): jest.Mocked<RsvpActions> {
  return {
    chooseAttendance: jest.fn<ReturnType<RsvpActions["chooseAttendance"]>, Parameters<RsvpActions["chooseAttendance"]>>(async () => ({ ok: true as const })),
    saveDetails: jest.fn<ReturnType<RsvpActions["saveDetails"]>, Parameters<RsvpActions["saveDetails"]>>(async () => ({ ok: true as const, guestsAlreadyListed: 0 })),
    signHere: jest.fn<ReturnType<RsvpActions["signHere"]>, Parameters<RsvpActions["signHere"]>>(async () => ({ ok: true as const })),
  };
}

function renderForm(a = actions(), init: Partial<RsvpInitial> = {}) {
  render(<RsvpForm studentName="เด็กเอ ทดสอบ" teamName="เมนิเฟส" initial={{ ...initial, ...init }} parentLink="https://example.test/p/abc" late={false} actions={a} />);
  return a;
}

describe("RsvpForm", () => {
  it("asks whether they'd like to come in Angpao's words", () => {
    renderForm();
    expect(screen.getByRole("heading", { name: "สนใจมาเข้าร่วม Demo Day ไหม" })).toBeInTheDocument();
  });

  it("lets a student bring one guest at most", () => {
    renderForm(actions(), { attending: true });
    fireEvent.click(screen.getByRole("button", { name: /เพิ่มคน/ }));
    expect(screen.queryByRole("button", { name: /เพิ่มคน/ })).toBeNull();
  });

  it("shows the day's facts first, with the map link", () => {
    renderForm();
    expect(screen.getByText(/มีขนมและเครื่องดื่มให้/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /เปิดแผนที่/ })).toHaveAttribute("href", "https://maps.app.goo.gl/1kKDiYk2h9Ph1VnH9");
  });

  it("saves 'not coming' and shows nothing else", async () => {
    const a = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "ไม่มา" }));
    await waitFor(() => expect(a.chooseAttendance).toHaveBeenCalledWith(false));
    expect(screen.queryByText("ผู้ปกครองยินยอม")).toBeNull();
    expect(screen.queryByText(/หนังสือเชิญ/)).toBeNull();
  });

  it("after 'coming', offers both ways for the parent to sign, and the link", async () => {
    const a = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "มา" }));
    await waitFor(() => expect(a.chooseAttendance).toHaveBeenCalledWith(true));
    expect(await screen.findByText("ผู้ปกครองยินยอม")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ให้ผู้ปกครองเซ็นบนเครื่องนี้" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ส่งลิงก์ให้ผู้ปกครอง" }));
    expect(screen.getByDisplayValue("https://example.test/p/abc")).toBeInTheDocument();
  });

  it("shows who signed once the parent has", () => {
    renderForm(actions(), { attending: true, parentSigned: { name: "สมศรี", at: "2026-12-09T12:00:00Z" } });
    expect(screen.getByText(/ผู้ปกครองเซ็นแล้ว · สมศรี/)).toBeInTheDocument();
  });

  it("won't send a letter request without the school and the Thai name", async () => {
    const a = renderForm(actions(), { attending: true });
    fireEvent.click(screen.getByRole("button", { name: "ต้องการ" }));
    fireEvent.click(screen.getByRole("button", { name: "ส่งคำตอบ" }));
    expect(await screen.findByText(/ยังกรอกไม่ครบ/)).toBeInTheDocument();
    expect(a.saveDetails).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("ชื่อโรงเรียน"), { target: { value: "รร.ตัวอย่าง" } });
    fireEvent.change(screen.getByLabelText(/ชื่อ-นามสกุลภาษาไทย/), { target: { value: "ด.ญ.เอ ทดสอบ" } });
    fireEvent.click(screen.getByRole("button", { name: "ส่งคำตอบ" }));
    await waitFor(() =>
      expect(a.saveDetails).toHaveBeenCalledWith({ letterWanted: true, letterSchool: "รร.ตัวอย่าง", letterFullNameTh: "ด.ญ.เอ ทดสอบ", guests: [] }),
    );
  });

  it("tells a student who asked for a letter that it comes on Discord once signed", () => {
    renderForm(actions(), { attending: true, letterWanted: true, letterSchool: "รร.เอ", letterFullNameTh: "ด.ญ.เอ", letter: { issued: true, ready: false } });
    expect(screen.getByText(/ส่งให้ทาง Discord/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ดาวน์โหลดหนังสือเชิญ/ })).toBeNull();
  });

  it("offers the signed letter as a download", () => {
    renderForm(actions(), { attending: true, letterWanted: true, letterSchool: "รร.เอ", letterFullNameTh: "ด.ญ.เอ", letter: { issued: true, ready: true } });
    expect(screen.getByRole("link", { name: /ดาวน์โหลดหนังสือเชิญ/ })).toHaveAttribute("href", "/api/hackathon/elemental/demo-day/letter");
  });
});
