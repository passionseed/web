import { act, fireEvent, render, screen } from "@testing-library/react";
import { WorldProvider } from "@/lib/next/world/store";
import { reduce, type ActionName, type Actions } from "@/lib/next/world/reduce";
import { createWorld } from "@/lib/next/world/seed";
import type { World } from "@/lib/next/types";
import { DoScreen } from "../DoScreen";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/next" }));
// The drawn places need a real canvas. The watched shop is a button here: pressing it is one happening.
jest.mock("@/components/next/ui/PlaceView", () => ({ PlaceView: () => null }));
jest.mock("@/components/next/town/VisitScene", () => ({
  VisitScene: ({ running, onHappen }: { running: boolean; onHappen: () => void }) => <button type="button" disabled={!running} onClick={onHappen}>happens</button>,
}));

/** ทีมเรือส้ม with ป้านวล's yes, ready for the first step. */
function accepted(): World {
  let world = createWorld();
  const run = <Name extends ActionName>(by: string, name: Name, input: Actions[Name]) => {
    const next = reduce(world, by, name, input);
    if (!next.outcome.ok) throw new Error(next.outcome.why);
    world = next.world;
    return next.outcome.id ?? "";
  };
  const problemId = run("nuan", "postProblem", { kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1], timesPerDay: 5, minutesEach: 5, bahtEach: 0, today: "จำเอา ไม่ได้จด", freeTimes: ["afternoon"] });
  const requestId = run("mind", "askForProblem", { problemId, guess: "จำไม่ทัน", whyId: "x", whyLine: "กินบ่อย", ask: "watch20", meet: { date: "2027-01-19", time: "14:30" } });
  run("nan", "checkRequest", { requestId, items: { place: true, time: true, together: true, parents: true }, answer: "pass" });
  run("nuan", "answerRequest", { requestId, answer: "yes" });
  return world;
}

// The store reads storage once per page load, so this file plays one town from start to finish.
beforeAll(() => {
  // jsdom has no matchMedia; nobody here asked for less motion.
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false }) as MediaQueryList;
  localStorage.setItem("passionseed:next:world", JSON.stringify(accepted()));
  localStorage.setItem("passionseed:next:me", "mind");
});
const saved = (): World => JSON.parse(localStorage.getItem("passionseed:next:world")!);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const open = async () => {
  render(<WorldProvider><DoScreen teamId="t-orange" /></WorldProvider>);
  await act(async () => {});
};

it("talks: asks, hears an answer after a beat, thanks, and logs it as it happened", async () => {
  jest.useFakeTimers();
  await open();
  const questions = () => screen.getAllByRole("button").filter((button) => button.className.includes("nx-choice"));
  const first = questions()[0].textContent!;
  fireEvent.click(questions()[0]);
  expect(screen.queryByRole("button", { name: first })).toBeNull();
  expect(screen.getByRole("log").textContent).not.toContain("เที่ยงครึ่งคนเต็มร้าน");
  act(() => { jest.advanceTimersByTime(1000); });
  expect(screen.getByRole("log").textContent).toContain("เที่ยงครึ่งคนเต็มร้าน");
  expect(screen.queryByRole("button", { name: "พอแล้ว ขอบคุณ" })).toBeNull();
  fireEvent.click(questions()[0]);
  act(() => { jest.advanceTimersByTime(1000); });
  tap("พอแล้ว ขอบคุณ");
  tap("จดไว้");
  jest.useRealTimers();
  const line = saved().evidence.at(-1)!;
  expect(line.kind).toBe("talk");
  expect(line.sample).toBeUndefined();
  expect(line.what).toContain("เที่ยงครึ่งคนเต็มร้าน ของโต๊ะ 4 ไปอยู่โต๊ะ 2 · จดเอง ทำเอง แล้วให้อีกคนยกไป");
  expect(push).toHaveBeenLastCalledWith("/next/team/t-orange");
});

it("sends what the maker counted, not what really happened", async () => {
  jest.useFakeTimers();
  await open();
  // Two go, always: unpicking one of the two does nothing.
  tap("มายด์");
  expect(screen.getByRole("button", { name: "มายด์" }).getAttribute("aria-pressed")).toBe("true");
  tap("เริ่มยืนดู");
  tap("happens");
  tap("happens");
  tap("happens");
  tap(/^เห็นแล้ว/);
  tap(/^เห็นแล้ว/); // a double tap: the same thing seen once
  act(() => { jest.advanceTimersByTime(1000); });
  tap(/^เห็นแล้ว/);
  tap("ลบออก 1");
  act(() => { jest.advanceTimersByTime(6000); });
  tap("พอแล้ว");
  expect(screen.getByText("นับได้ 1 ครั้ง ใน 7 นาที")).toBeTruthy();
  expect(screen.getByText(/บ่อยกว่าที่เห็น/)).toBeTruthy();
  tap("จดไว้");
  jest.useRealTimers();
  expect(saved().evidence.at(-1)!.artifact).toMatchObject({ type: "count", count: 1, minutes: 7 });
});

it("sends the two sample sketches and goes to the town", async () => {
  await open();
  tap("เติมตัวอย่างให้");
  tap(/ให้เลือก|เลือก$/);
  expect(saved().projects.at(-1)!.sketches.map((sketch) => sketch.form)).toEqual(["screen", "paper"]);
  expect(push).toHaveBeenLastCalledWith("/next");
});

it("says who has it once it's not the maker's turn", async () => {
  await open();
  expect(screen.getByText(/ตัดออกหนึ่งแบบ/)).toBeTruthy();
});
