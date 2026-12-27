import { render, screen } from "@testing-library/react";

import { HandInForm } from "../HandInForm";
import type { HandIn } from "@/lib/supabase/hackathon-research";

jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("@/app/hackathon/join/[token]/research-actions", () => ({ handInUploadUrl: jest.fn(), submitHandIn: jest.fn() }));

const saved = {
  projectName: "ตัวอย่าง",
  projectNameEn: null,
  element: "earth",
  problemTh: "ปัญหา",
  problemEn: null,
  description: "วิธีแก้",
  solutionEn: null,
  videoUrl: "https://example.com/v.mp4",
  prototypeUrl: null,
  coverImageUrl: "https://example.com/c.jpg",
  screenshotUrls: ["https://example.com/s.jpg"],
  submittedAt: "2026-12-13T10:00:00.000Z",
  updatedAt: "2026-12-13T10:00:00.000Z",
} as unknown as HandIn;

describe("HandInForm: the certificate button (Angpao, 2026-12-13)", () => {
  it("shows beside saving again once the team has handed in", () => {
    render(<HandInForm token="t" existing={saved} teamElement={null} />);
    expect(screen.getByRole("link", { name: "รับเกียรติบัตร" })).toHaveAttribute("href", "/hackathon/elemental/certificate");
    expect(screen.getByRole("button", { name: "บันทึกผลงาน" })).toBeInTheDocument();
  });
  it("is not there before the first hand-in", () => {
    render(<HandInForm token="t" existing={null} teamElement={null} />);
    expect(screen.queryByRole("link", { name: "รับเกียรติบัตร" })).toBeNull();
  });
});
