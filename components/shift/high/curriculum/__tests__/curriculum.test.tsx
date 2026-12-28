import { render, screen } from "@testing-library/react";

import * as copy from "@/lib/content/shift-high/curriculum";

import { ShiftHighCurriculum } from "../ShiftHighCurriculum";

const { EVERY_LOOP, FIRST_LOOP_PLANETS, PLANETS, SECTIONS, SKILL_COUNT } = copy;

beforeAll(() => {
  // jsdom has none. The pill only uses it to underline the section being read.
  window.IntersectionObserver ??= class { observe() {} disconnect() {} } as unknown as typeof IntersectionObserver;
});

describe("SHIFT High curriculum page", () => {
  it("shows 7 planets and 9 skills with two levels each", () => {
    expect(PLANETS.map(({ n }) => n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(SKILL_COUNT).toBe(9);
    const { container } = render(<ShiftHighCurriculum />);
    for (const { name, levels } of [...PLANETS, ...EVERY_LOOP]) {
      expect(screen.getByText(name, { selector: "p" })).toBeInTheDocument();
      for (const task of levels) expect(container).toHaveTextContent(task);
    }
    for (const { question, know } of PLANETS) {
      expect(screen.getByRole("heading", { name: question })).toBeInTheDocument();
      for (const sign of know) expect(container).toHaveTextContent(sign);
    }
  });

  it("keeps the longer reading closed behind one button for each skill that has some", () => {
    const { container } = render(<ShiftHighCurriculum />);
    const folds = [...container.querySelectorAll("details")];
    // ช่วยทีมอื่น is new: nothing longer is written for it yet.
    expect(folds.map((fold) => fold.open)).toEqual(Array(SKILL_COUNT - 1).fill(false));
    for (const skill of [...PLANETS, ...EVERY_LOOP].filter(({ id }) => id)) {
      const about = copy.aboutSkill(skill);
      expect(about).toBeDefined();
      expect(folds.some((fold) => fold.textContent?.includes(about!.why) && fold.textContent.includes(skill.name))).toBe(true);
    }
  });

  it("marks only the planets of the first loop", () => {
    render(<ShiftHighCurriculum />);
    expect(screen.getAllByText(copy.SKY.first)).toHaveLength(FIRST_LOOP_PLANETS.length);
  });

  it("has a section for every link in the bar", () => {
    const { container } = render(<ShiftHighCurriculum />);
    for (const { id, tab, title } of SECTIONS) {
      expect(screen.getByRole("link", { name: tab })).toHaveAttribute("href", `#${id}`);
      expect(container.querySelector(`#${id}`)).toHaveAccessibleName(title);
    }
  });

  it("has left the 12 stations, their gates and the em dash behind, and never asks for a name", () => {
    const { container } = render(<ShiftHighCurriculum />);
    expect(container.textContent).not.toMatch(/สถานี|ด่าน|ชื่อเล่น|ลิสต์ชื่อ|—/);
  });
});
