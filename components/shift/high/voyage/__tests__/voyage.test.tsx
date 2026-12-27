import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { VOYAGE_SAFETY } from "@/lib/content/shift-high/safety";
import { FIRST_LOOP, NOT_YET, OPENER, PLANETS, PROMPTS } from "@/lib/content/shift-high/voyage";
import { SAMPLE_VOYAGES } from "@/lib/shift-high/voyageSample";

import { BlackHolePage } from "../BlackHolePage";
import { LandLoop } from "../LandLoop";
import { LoopPage } from "../LoopPage";
import { MentorBrief } from "../MentorBrief";
import { MentorTeams } from "../MentorTeams";
import { PlanetPage } from "../PlanetPage";
import { PlanLoop } from "../PlanLoop";
import { VoyageHome } from "../VoyageHome";
import { VoyageLog } from "../VoyageLog";
import { VOYAGE_KEY, VoyageProvider } from "../VoyageProvider";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/shift-high/voyage" }));

beforeAll(() => {
  window.scrollTo = jest.fn();
});
beforeEach(() => {
  window.sessionStorage.clear();
  push.mockClear();
});

const as = (mineId: string) => window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify({ mineId }));
const show = (page: ReactNode) => render(<VoyageProvider>{page}</VoyageProvider>);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const write = (text: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
const say = (text: string) => {
  write(text);
  tap("ต่อไป");
};
const asked = () => screen.getByRole("heading", { level: 1 }).textContent;
const saved = (id: string) => JSON.parse(window.sessionStorage.getItem(VOYAGE_KEY)!).teams.find((team: { id: string }) => team.id === id);
/** The letters in view before anything is opened. */
const letters = (container: HTMLElement) => {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const el of copy.querySelectorAll("details > :not(summary)")) el.remove();
  return copy.textContent!.replace(/\s/g, "").length;
};

describe("the student side", () => {
  it.each(["new", "one", "three", "stuck"])("opens on the sky of team %s: every planet open, one button, few words", (id) => {
    as(id);
    const { container } = show(<VoyageHome />);
    for (const { n, name } of PLANETS) expect(screen.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("href", `/shift-high/voyage/planet/${n}`);
    expect(letters(container)).toBeLessThan(260);
  });

  it("starts loop 1 with only a captain, a guess, who and when to fill in", () => {
    show(<PlanLoop />);
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toHaveTextContent("กัปตัน");
    tap(/เอ/);
    tap("ต่อไป");
    say("ทุกคนลืมรดน้ำ");
    expect(screen.getByText(VOYAGE_SAFETY.hint).closest("summary")).not.toBeNull();
    tap(/^คนที่โรงเรียน/);
    say("คนดูแลแปลงผัก");
    fireEvent.click(screen.getAllByRole("button").at(-1)!);
    expect(asked()).toBe(FIRST_LOOP.question);
    tap("ออกบิน");
    expect(saved("new").loops[0]).toMatchObject({ way: "build", planets: [1, 3, 5], captains: ["เอ"], circle: "school", landing: null });
  });

  it("lets a team pick everything from loop 2 on, at most three planets, whoever has not led yet first", () => {
    as("one");
    show(<PlanLoop />);
    expect(screen.getAllByRole("button", { pressed: false }).map((el) => el.textContent)[0]).toContain("อี");
    tap(/^อี/);
    tap("ต่อไป");
    // All four are offered, in no order that has to be followed, and the last one may be picked first.
    for (const { ask } of PROMPTS) expect(screen.getByRole("button", { name: new RegExp(`^${ask}`) })).toBeEnabled();
    tap(new RegExp(`^${PROMPTS[3].ask}`));
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toHaveTextContent("เพราะอะไร");
    fireEvent.change(screen.getByLabelText("เพราะอะไร"), { target: { value: "ถ้าไม่กลับมา ก็ไม่มีใครใช้" } });
    tap("ต่อไป");
    tap("ถามเขา");
    tap(/ตอนนี้แก้ยังไง/);
    tap(/เราช่วยอะไร/);
    // Been there in loop 1, so it asks for more this time.
    expect(screen.getByText(PLANETS[2].deeper)).toBeInTheDocument();
    tap(/คนจริงลอง/);
    expect(screen.getByRole("button", { name: /ใครเจอปัญหา/ })).toBeDisabled();
  });

  it("goes back to someone it has met with one tap", () => {
    as("one");
    window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify({ mineId: "one", drafts: { "plan:one:2:false": { captains: ["อี"], question: "x", why: "y", way: "ask", planets: [2], guess: "z", at: "circle" } } }));
    show(<PlanLoop />);
    tap(/^กลับไปหาเพื่อนที่เพิ่งย้ายมาเทอมนี้/);
    // Who it is is known already, so the next question is the day.
    expect(asked()).toBe("วันไหน");
  });

  it("does not close a loop on praise or on nobody, and says what to do next", () => {
    as("three");
    show(<LandLoop />);
    tap("มีแต่เรื่องที่เคยคุยไว้ก่อนหน้านี้");
    expect(screen.getByRole("status")).toHaveTextContent(NOT_YET.old);
    tap("เขาบอกว่าดี น่าใช้");
    expect(screen.getByRole("status")).toHaveTextContent(NOT_YET.praise);
    tap("ยังไม่ได้เจอใคร");
    expect(screen.getByRole("link", { name: "เปลี่ยนคน วัน หรือวิธี" })).toHaveAttribute("href", "/shift-high/voyage/plan");
    expect(saved("three").loops[3].landing).toBeNull();
    tap("เราเห็นเขาทำ");
    say("เปิดใช้เองตอนเช้า");
    say("เขาใช้เองได้แล้ว");
    tap("ปิดรอบที่ 4");
    expect(saved("three").loops[3].landing).toMatchObject({ did: "เปิดใช้เองตอนเช้า", think: "เขาใช้เองได้แล้ว" });
  });

  it("keeps guess, what they did and what changed for every loop, the first one first", () => {
    as("three");
    show(<VoyageLog />);
    const rounds = screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent);
    expect(rounds).toEqual(["รอบที่ 1", "รอบที่ 2", "รอบที่ 3", "รอบที่ 4 กำลังบิน"]);
    for (const label of ["เราเดาว่า", "เขาทำ", "เราเลยคิดว่า"]) expect(screen.getAllByText(label)).toHaveLength(3);
  });

  it("sends the captain with a teammate, and asks for a further step on a planet used before", () => {
    as("three");
    show(<LoopPage />);
    expect(screen.getByText("กัปตัน เอฟ").parentElement).toHaveTextContent("เพื่อนในทีมไปด้วยอย่างน้อย 1 คน");
    expect(screen.getByText(PLANETS[4].deeper)).toBeInTheDocument();
    expect(screen.getByText(PLANETS[5].first)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(OPENER.line))).toBeInTheDocument();
  });

  it("opens any planet on day one, with no lock and no pass", () => {
    const { container } = show(<PlanetPage n={7} />);
    expect(screen.getByText(PLANETS[6].first)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/ผ่าน|รอพี่|ล็อก/);
  });

  it("parks in the black hole with one line, and leaves when the team says so", () => {
    const { unmount } = show(<BlackHolePage />);
    expect(screen.getByRole("button", { name: "บอกพี่" })).toBeDisabled();
    write("ไม่มีใครตอบเลย");
    tap("บอกพี่");
    expect(saved("new").stuck).toBe("ไม่มีใครตอบเลย");
    unmount();
    show(<BlackHolePage />);
    tap("ออกจากหลุมดำ");
    expect(saved("new").stuck).toBeNull();
  });
});

describe("the safety rules", () => {
  const flyTo = (circle: string) => {
    const teams = SAMPLE_VOYAGES.map((team) => (team.id === "three" ? { ...team, loops: team.loops.map((loop) => ({ ...loop, circle })) } : team));
    window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify({ mineId: "three", teams }));
    show(<LoopPage />);
  };
  it("ask staff to check a place only when it may be outside home and school", () => {
    flyTo("known");
    expect(screen.getAllByText(VOYAGE_SAFETY.elsewhere).some((el) => !el.closest("details"))).toBe(true);
  });
  it("need no check at school, and no teammate for someone's own home", () => {
    flyTo("home");
    expect(screen.getAllByText(VOYAGE_SAFETY.elsewhere).every((el) => el.closest("details"))).toBe(true);
    expect(screen.getByText("กัปตัน เอฟ").parentElement).toHaveTextContent("คุยกับคนในบ้านตัวเอง ไปคนเดียวได้");
  });
});

describe("the mentor side", () => {
  it("says who to talk to first and folds the rest", () => {
    show(<MentorTeams />);
    expect(asked()).toBe("คุยกับ 3 ทีมนี้ก่อน");
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/shift-high/voyage/mentor/stuck");
    expect(screen.getByRole("link", { name: /ทีมสมมติ ค/, hidden: true }).closest("details")).not.toBeNull();
  });

  it.each(SAMPLE_VOYAGES.map((team) => [team.id]))("keeps team %s to a minute of reading, with no way to pass or fail", (id) => {
    const { container } = show(<MentorBrief id={id} />);
    expect(letters(container)).toBeLessThan(700);
    for (const button of screen.queryAllByRole("button")) expect(button.textContent).not.toMatch(/ผ่าน/);
    expect(screen.getByText("คนจริงทำอะไรให้ทีมเห็น")).toBeInTheDocument();
  });

  it("answers the loop, and the team reads it in its log", () => {
    const view = show(<MentorBrief id="one" />);
    expect(screen.getByText("อี โอ")).toBeInTheDocument();
    write("เขาไปผิดตึกตอนไหน");
    tap("ส่งให้ทั้งทีม");
    expect(saved("one").loops[0].replies[0].text).toBe("เขาไปผิดตึกตอนไหน");
    view.unmount();
    window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify({ ...JSON.parse(window.sessionStorage.getItem(VOYAGE_KEY)!), mineId: "one" }));
    show(<VoyageLog />);
    expect(screen.getByText("เขาไปผิดตึกตอนไหน")).toBeInTheDocument();
  });
});
