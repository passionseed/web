import { render } from "@testing-library/react";

import { BELTS, SKILLS, STATIONS } from "@/lib/content/shift-high";

import { curriculumBranches, curriculumZones, skillAnchor, stationAnchor } from "../outline";
import { ShiftHighCurriculum } from "../ShiftHighCurriculum";

describe("SHIFT High curriculum page", () => {
  it("places every station in a zone and every skill in a branch, once", () => {
    const stations = curriculumZones().flatMap((z) => z.stations.map((st) => st.n));
    expect(stations.sort((a, b) => a - b)).toEqual(STATIONS.map((st) => st.n).sort((a, b) => a - b));
    const skills = curriculumBranches().flatMap((b) => b.skills.map((sk) => sk.id));
    expect(skills.sort()).toEqual(SKILLS.map((sk) => sk.id).sort());
    expect(curriculumZones().filter((z) => z.belt).length).toBe(BELTS.length);
  });

  it("renders an anchor for every station and skill, and every skill link lands on one", () => {
    const { container } = render(<ShiftHighCurriculum />);
    for (const st of STATIONS) expect(container.querySelector(`#${stationAnchor(st.n)}`)).not.toBeNull();
    for (const sk of SKILLS) expect(container.querySelector(`#${skillAnchor(sk.id)}`)).not.toBeNull();
    expect(container.querySelector("#station-1")).not.toBeNull();
    expect(container.querySelector("#skill-mom-test")).not.toBeNull();

    const hashes = [...container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map((a) => a.getAttribute("href")!.slice(1));
    for (const id of hashes) expect(container.querySelector(`[id="${id}"]`)).not.toBeNull();
  });

  it("shows every level of every skill", () => {
    const { container } = render(<ShiftHighCurriculum />);
    for (const sk of SKILLS) {
      const levels = container.querySelectorAll(`#${skillAnchor(sk.id)} ol > li`);
      expect(levels.length).toBe(sk.levels.length);
    }
  });
});
