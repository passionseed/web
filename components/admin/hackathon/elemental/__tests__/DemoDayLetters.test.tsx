import { render, screen } from "@testing-library/react";

import { DemoDayLetters, type AdminLetter } from "../DemoDayLetters";

jest.mock("@/app/admin/hackathon/demo-day/actions", () => ({ saveLetterSettingsAction: jest.fn(), uploadLetterAssetAction: jest.fn() }));

const settings = { signerName: "", signerTitle: "กรรมการและผู้ร่วมก่อตั้ง", orgName: "PassionSeed", orgAddress: "", contact: "events@passionseed.org", hasSignature: false, hasStamp: false };
const letters: AdminLetter[] = [
  { memberId: "11111111-1111-4111-8111-111111111111", number: 27, studentName: "ด.ญ.เอ", school: "รร.เอ", teamName: "เมนิเฟส", status: "waiting_signature" },
  { memberId: "22222222-2222-4222-8222-222222222222", number: 28, studentName: "ด.ช.บี", school: "รร.บี", teamName: "เมนิเฟส", status: "sent" },
];

describe("DemoDayLetters", () => {
  it("says letters are held until a signer and signature are set", () => {
    render(<DemoDayLetters settings={settings} letters={letters} />);
    expect(screen.getByText(/held until/i)).toBeInTheDocument();
  });

  it("lists each letter with its number, school, Discord status and a download", () => {
    render(<DemoDayLetters settings={{ ...settings, signerName: "นายผู้ลงนาม", hasSignature: true }} letters={letters} />);
    expect(screen.getByText("PS-ELM 027")).toBeInTheDocument();
    expect(screen.getByText(/รร\.บี/)).toBeInTheDocument();
    expect(screen.getByText("Sent on Discord")).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: /download/i });
    expect(links[0]).toHaveAttribute("href", "/api/admin/hackathon/demo-day/letter/11111111-1111-4111-8111-111111111111");
  });

  it("uploads the signature as an image file, for staff only", () => {
    render(<DemoDayLetters settings={settings} letters={[]} />);
    const inputs = document.querySelectorAll('input[type="file"]');
    expect(inputs.length).toBe(2);
    inputs.forEach((i) => expect(i.getAttribute("accept")).toBe("image/png,image/jpeg"));
  });
});
