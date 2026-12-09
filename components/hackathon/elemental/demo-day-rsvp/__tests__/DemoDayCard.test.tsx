import { render, screen } from "@testing-library/react";

import { DemoDayCard } from "../DemoDayCard";

describe("DemoDayCard on the home page", () => {
  it("asks an invited student who hasn't answered to fill in the form", () => {
    render(<DemoDayCard state="none" />);
    expect(screen.getByText(/ทีมของคุณได้รับเชิญไป Demo Day/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ตอบแบบฟอร์ม/ })).toHaveAttribute("href", "/hackathon/elemental/demo-day");
  });

  it("reminds a student who is coming that a parent still has to sign", () => {
    render(<DemoDayCard state="waiting_parent" />);
    expect(screen.getByText(/รอผู้ปกครองเซ็น/)).toBeInTheDocument();
  });

  it("says it's done once signed, with a link to edit", () => {
    render(<DemoDayCard state="done" />);
    expect(screen.getByText(/ตอบแล้ว/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /แก้คำตอบ/ })).toBeInTheDocument();
  });

  it("stays quiet but editable for a student who isn't coming", () => {
    render(<DemoDayCard state="not_coming" />);
    expect(screen.getByText(/ไม่มา/)).toBeInTheDocument();
  });
});
