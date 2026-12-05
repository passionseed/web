import { render, screen } from "@testing-library/react";

import { Countdown } from "../Countdown";

const AT = "2026-12-04T12:00:00Z";

describe("Countdown", () => {
  it("wraps the time left in its prefix and suffix", () => {
    render(<Countdown at={AT} frozenNow="2026-12-02T09:00:00Z" prefix="อีก " suffix=" เปิดงาน" doneText="ถึงเวลาเปิดงานแล้ว" />);
    expect(screen.getByText("อีก 2 วัน 3 ชม. เปิดงาน")).toBeInTheDocument();
  });

  it("shows only the done text once the time passes, never 'อีก ปิดรับแล้ว'", () => {
    render(<Countdown at={AT} frozenNow="2026-12-04T12:00:00Z" prefix="อีก " doneText="ปิดรับแล้ว" />);
    expect(screen.getByText("ปิดรับแล้ว")).toBeInTheDocument();
    expect(screen.queryByText(/อีก/)).toBeNull();
  });
});
