import { render, screen } from "@testing-library/react";

import { CORE_SKILLS, SKILLS, skillById, STATIONS } from "@/lib/content/shift-high";

import { SkillTree } from "../SkillTree";
import { SkillBody, StationBody } from "../SkySheet";

jest.mock("@/app/shift-high/actions", () => ({ grantSkill: jest.fn(), revokeSkill: jest.fn(), moveShip: jest.fn() }));

const station1 = STATIONS.find((st) => st.n === 1)!;

beforeAll(() => {
  window.matchMedia = ((query: string) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

describe("skills a team sees now, in the sheets", () => {
  it("lists every skill of a station in the current stage as an open tile, with nothing folded", () => {
    const { container } = render(<StationBody station={station1} levels={new Map()} zone={1} ship={null} onSkill={() => {}} />);
    expect(screen.getByText("หาคนที่ใช่มาคุย").closest("button")?.textContent).toContain("0/5");
    expect(screen.getByText("ขุดถึงราก มองทั้งระบบ").closest("button")?.textContent).toContain("0/5");
    expect(container.textContent).not.toContain("รอบหน้า");
  });

  it("marks a passed stage's other skills as passed", () => {
    const station4 = STATIONS.find((st) => st.n === 4)!;
    render(<StationBody station={station4} levels={new Map()} zone={2} ship={null} onSkill={() => {}} />);
    expect(screen.getByText("หาช่องว่าง").closest("button")?.textContent).toContain("ผ่านมาแล้ว");
    expect(screen.getByText("หาคนที่ใช่มาคุย").closest("button")?.textContent).toContain("0/5");
  });

  it("hides the next goal of a skill not open yet", () => {
    const skill = skillById("value-prop")!;
    const { container } = render(<SkillBody skill={skill} level={0} reach="ahead" ship={null} noteFor={() => undefined} onSelect={() => {}} />);
    expect(container.querySelector('[data-kind="goal"]')).toBeNull();
    expect(screen.queryByText(/เป้าต่อไป/)).toBeNull();
  });

  it("gives mentors round 1's core skills first, and every other skill folded", () => {
    const { container } = render(<SkillTree grants={[]} studentId="00000000-0000-0000-0000-000000000000" />);
    const rows = [...container.querySelectorAll("details[id]")].map((d) => d.id);
    expect(rows.slice(0, CORE_SKILLS.length)).toEqual([...CORE_SKILLS]);
    expect(rows.length).toBe(SKILLS.length);
  });
});
