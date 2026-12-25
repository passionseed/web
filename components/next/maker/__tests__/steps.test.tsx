import { act, fireEvent, render, screen } from "@testing-library/react";
import { WorldProvider } from "@/lib/next/world/store";
import { reduce, type ActionName, type Actions } from "@/lib/next/world/reduce";
import { createWorld } from "@/lib/next/world/seed";
import type { World } from "@/lib/next/types";
import { DoScreen } from "../DoScreen";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/next" }));
// The editor and the thing itself are tested in components/next/tools.

/** ทีมเรือส้ม with ป้านวล's yes, ready for the first step. */
function accepted(): World {
  let world = createWorld();
  const run = <Name extends ActionName>(by: string, name: Name, input: Actions[Name]) => {
    const next = reduce(world, by, name, input);
    if (!next.outcome.ok) throw new Error(next.outcome.why);
    world = next.world;
    return next.outcome.id ?? "";
  };
  const problemId = run("nuan", "postProblem", { kindId: "wrong-table", title: "ส่งผิดโต๊ะ", days: [1], timesPerDay: 5, minutesEach: 5, bahtEach: 0, today: "จด", freeTimes: ["afternoon"] });
  const requestId = run("mind", "askForProblem", { problemId, guess: "จำไม่ทัน", whyId: "x", whyLine: "กินบ่อย", ask: "watch20", meet: { date: "2027-01-19", time: "14:30" } });
  run("nan", "checkRequest", { requestId, items: { place: true, time: true, together: true, parents: true }, answer: "pass" });
  run("nuan", "answerRequest", { requestId, answer: "yes" });
  return world;
}

// The store reads storage once per page load, so this file plays one town from start to finish.
beforeAll(() => {
  localStorage.setItem("passionseed:next:world", JSON.stringify(accepted()));
  localStorage.setItem("passionseed:next:me", "mind");
});
const saved = (): World => JSON.parse(localStorage.getItem("passionseed:next:world")!);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const open = async () => {
  render(<WorldProvider><DoScreen teamId="t-orange" /></WorldProvider>);
  await act(async () => {});
};

it("logs a talk filled with the sample button, marked as a sample", async () => {
  await open();
  tap("เติมตัวอย่างให้");
  tap("จดไว้");
  expect(saved().evidence.at(-1)).toMatchObject({ kind: "talk", sample: true });
  expect(push).toHaveBeenLastCalledWith("/next/team/t-orange");
});

it("counts each tap, takes one back, and logs the visit", async () => {
  jest.useFakeTimers();
  await open();
  tap("เริ่มยืนดู");
  tap(/^นับเพิ่ม/);
  tap(/^นับเพิ่ม/);
  tap(/^นับเพิ่ม/);
  tap("เอาออกหนึ่ง");
  act(() => { jest.advanceTimersByTime(7000); });
  tap("พอแล้ว");
  jest.useRealTimers();
  const line = saved().evidence.at(-1)!;
  expect(line.artifact).toMatchObject({ type: "count", count: 2, minutes: 7 });
  expect(line.sample).toBeUndefined();
});

it("sends the two sample sketches and goes to the town", async () => {
  await open();
  tap("เติมตัวอย่างให้");
  tap(/ให้เลือก|เลือก$/);
  expect(saved().projects.at(-1)!.sketches).toHaveLength(2);
  expect(push).toHaveBeenLastCalledWith("/next");
});

it("says who has it once it's not the maker's turn", async () => {
  await open();
  expect(screen.getByText(/ตัดออกหนึ่งแบบ/)).toBeTruthy();
});
