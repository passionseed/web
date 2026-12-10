import { fireEvent, render, screen, within } from "@testing-library/react";

import { PARENT_AGREE_LABEL, parentSummaryRows } from "@/lib/hackathon/elemental/parent-summary";

import { ParentView } from "../ParentView";

// The page's server actions: the demo never calls them.
jest.mock("@/app/hackathon/elemental/parent/actions", () => ({
  submitElementalParentDecision: jest.fn(),
  changeElementalParentResearch: jest.fn(),
  withdrawElementalParentDecision: jest.fn(),
}));

const base = {
  who: "มิว",
  fullName: "ตัวอย่าง ทดสอบ",
  signerName: "ผู้ปกครอง ทดสอบ" as string | null,
  state: "waiting" as const,
  research: null,
  linkUntil: "15 ธ.ค.",
  demo: true,
};

function details(summary: RegExp | string): HTMLDetailsElement {
  return screen.getByText(summary, { selector: "summary" }).closest("details") as HTMLDetailsElement;
}

describe("the parent page: one tap, less text (Big, 2026-12-01)", () => {
  it("shows the key facts and one prominent button, signed with the sign-up's parent name", () => {
    render(<ParentView {...base} />);
    for (const row of parentSummaryRows("มิว")) expect(screen.getByText(row.text)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: PARENT_AGREE_LABEL })).toBeEnabled();
    expect(screen.getByText("ผู้ปกครอง ทดสอบ")).toBeInTheDocument();
    // Nothing to type or tick.
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("states what the tap means, right at the button", () => {
    render(<ParentView {...base} />);
    const card = screen.getByRole("region", { name: "ความยินยอม" });
    expect(within(card).getByText(/ท่านยืนยันว่าเป็นผู้ปกครองของ ตัวอย่าง ทดสอบ/)).toHaveTextContent("ลงลายมือชื่ออิเล็กทรอนิกส์");
    expect(within(card).getByText(/ถอนความยินยอมได้ทุกเมื่อ/)).toBeInTheDocument();
  });

  it("folds the research question, never pre-selected, below the button", () => {
    render(<ParentView {...base} />);
    const research = details(/^งานวิจัย/);
    expect(research.open).toBe(false);
    expect(research).toHaveTextContent("ยังไม่ได้ตอบ");
    for (const choice of within(research).getAllByRole("button")) expect(choice).toHaveAttribute("aria-pressed", "false");
    const agree = screen.getByRole("button", { name: PARENT_AGREE_LABEL });
    expect(agree.compareDocumentPosition(research) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps every notice row, folded behind อ่านรายละเอียดทั้งหมด", () => {
    render(<ParentView {...base} />);
    const all = details("อ่านรายละเอียดทั้งหมด");
    expect(all.open).toBe(false);
    expect(within(all).getByText("สิทธิและช่องทางติดต่อ")).toBeInTheDocument();
    expect(within(all).getByText(/ผู้ควบคุมข้อมูลคือ PassionSeed/)).toBeInTheDocument();
    expect(within(all).getByText(/จะได้รับเกียรติบัตรเมื่อผู้ปกครองยินยอมแล้วเท่านั้น/)).toBeInTheDocument();
  });

  it("agrees in one tap, then offers the research question, still unanswered", () => {
    render(<ParentView {...base} />);
    fireEvent.click(screen.getByRole("button", { name: PARENT_AGREE_LABEL }));
    expect(screen.getByRole("status")).toHaveTextContent("บันทึกความยินยอมให้ มิว เข้าร่วมงานแล้วค่ะ");
    expect(details(/^งานวิจัย/)).toHaveTextContent("ยังไม่ได้ตอบ");
  });

  it("asks for the name only when the sign-up has none", () => {
    render(<ParentView {...base} signerName={null} />);
    const agree = screen.getByRole("button", { name: PARENT_AGREE_LABEL });
    expect(agree).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "ชื่อ-นามสกุลผู้ปกครอง" }), { target: { value: "พิมพ์ เอง" } });
    expect(agree).toBeEnabled();
  });

  it("lets the parent change the name and say how they're related, both optional", () => {
    render(<ParentView {...base} />);
    fireEvent.click(screen.getByRole("button", { name: "แก้ไข" }));
    expect(screen.getByRole("textbox", { name: "ชื่อ-นามสกุลผู้ปกครอง" })).toHaveValue("ผู้ปกครอง ทดสอบ");
    expect(screen.getByRole("group", { name: "ความเกี่ยวข้องกับ มิว" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: PARENT_AGREE_LABEL })).toBeEnabled();
  });

  it("follows the parent copy rules: no em dash, never น้อง", () => {
    const { container } = render(<ParentView {...base} />);
    expect(container.textContent).not.toContain("—");
    expect(container.textContent).not.toContain("น้อง");
  });
});
