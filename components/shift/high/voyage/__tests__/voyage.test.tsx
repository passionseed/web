import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";

import { VOYAGE_SAFETY } from "@/lib/content/shift-high/safety";
import { FIRST_LOOP, NOT_YET, OK_COPY, OPENERS, PLANETS, PROMPTS } from "@/lib/content/shift-high/voyage";
import { aboutSkills } from "@/lib/content/shift-high/voyage-about";
import { SKILLS as LIVE } from "@/lib/content/shift-high/skills";
import { PICTURE_WORDS, type PicturedSkill } from "@/lib/content/shift-high/voyage-pictures";
import { skillAt } from "@/lib/content/shift-high/voyage-skills";
import { wayOf } from "@/lib/shift-high/voyageMap";
import { SAMPLE_VOYAGES } from "@/lib/shift-high/voyageSample";
import { stretchOf } from "@/lib/shift-high/voyageScene";

import { AllPlanets } from "../AllPlanets";
import { BeforeLoop } from "../BeforeLoop";
import { BlackHolePage } from "../BlackHolePage";
import { Flight } from "../Flight";
import { FlyOn } from "../FlyOn";
import { Landed } from "../Landed";
import { LandLoop } from "../LandLoop";
import { LoopPage } from "../LoopPage";
import { MentorBrief } from "../MentorBrief";
import { MentorTeams } from "../MentorTeams";
import { PlanetPage } from "../PlanetPage";
import { PlanLoop } from "../PlanLoop";
import { AboutIt } from "../Story";
import { VoyageHome } from "../VoyageHome";
import { VoyageLog } from "../VoyageLog";
import { VOYAGE_KEY, VoyageProvider } from "../VoyageProvider";
import { VoyageShell } from "../VoyageShell";

const push = jest.fn();
const replace = jest.fn();
const back = jest.fn();
const mockRouter = { prefetch: jest.fn(), push, replace, back };
let mockPath = "/shift-high/voyage";
jest.mock("next/navigation", () => ({ useRouter: () => mockRouter, usePathname: () => mockPath }));

beforeAll(() => {
  window.scrollTo = jest.fn();
});
beforeEach(() => {
  window.sessionStorage.clear();
  push.mockClear();
  replace.mockClear();
  back.mockClear();
  mockPath = "/shift-high/voyage";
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
/** What is in view before anything is opened. */
const inView = (container: HTMLElement) => {
  const copy = container.cloneNode(true) as HTMLElement;
  for (const el of copy.querySelectorAll("details > :not(summary)")) el.remove();
  return copy.textContent!;
};
const letters = (container: HTMLElement) => inView(container).replace(/\s/g, "").length;

describe("the student side", () => {
  it.each(["new", "real", "one", "three", "eight", "stuck"])("opens on the sky of team %s with one line, one button, the way to all planets and few words", (id) => {
    as(id);
    const { container } = show(<VoyageHome />);
    expect(screen.getByRole("link", { name: "ดาวทั้งหมด" })).toHaveAttribute("href", "/shift-high/voyage/planets");
    expect(letters(container)).toBeLessThan(260);
  });

  it("brings the planets of the loop near, by name, and lists all seven with none locked", () => {
    as("three");
    const home = show(<VoyageHome />);
    for (const n of [5, 6]) expect(screen.getByRole("link", { name: new RegExp(`^${PLANETS[n - 1].name}`) })).toHaveAttribute("href", `/shift-high/voyage/planet/${n}`);
    expect(screen.queryByRole("link", { name: new RegExp(`^${PLANETS[0].name}`) })).toBeNull();
    home.unmount();
    show(<AllPlanets />);
    // Once on the map, once in the list under it.
    for (const { n, name } of PLANETS) {
      const links = screen.getAllByRole("link", { name: new RegExp(`^${name}`) });
      expect(links.map((el) => el.getAttribute("href"))).toEqual(Array(2).fill(`/shift-high/voyage/planet/${n}`));
    }
  });

  it("shows from which planet to which this loop goes, in words and as one line, and can fly it", () => {
    as("three");
    show(<AllPlanets />);
    expect(screen.getByText("รอบที่ 4: คนจริงลอง → กลับมาใช้ไหม")).toBeInTheDocument();
    const map = within(screen.getByRole("navigation", { name: "แผนที่ดาวทั้งหมด" }));
    expect(screen.getByRole("link", { name: "บินดูเส้นทาง" })).toBeInTheDocument();
    expect(document.querySelectorAll("nav > svg path")).toHaveLength(1);
    // How far the team has come, on the map as a whole and at each planet.
    expect(screen.getByText("บินครบ 3 รอบ · ไปมาแล้ว 5 ดาว")).toBeInTheDocument();
    expect(map.getByRole("link", { name: /^คนจริงลอง/ })).toHaveTextContent("2 รอบอยู่ในรอบนี้ ไปมาแล้ว 2 รอบ");
    expect(map.queryByRole("link", { name: "หลุมดำ" })).toBeNull();
  });

  it("tells a new team that it has not flown yet, once, and each planet's skill in the list", () => {
    as("new");
    show(<AllPlanets />);
    expect(screen.getByText("ยังไม่ได้ออกบิน")).toBeInTheDocument();
    const list = within(screen.getAllByRole("list")[0]);
    for (const { n } of PLANETS) expect(list.getByText(skillAt(n).name)).toBeInTheDocument();
    expect(list.queryByText(/ยังไม่เคยไป/)).toBeNull();
  });

  it("starts to fly even when the browser's first frame is dated before the start", async () => {
    const drawn = jest.fn();
    const nothing = new Proxy({ canvas: document.createElement("canvas"), measureText: () => ({ width: 80 }) } as Record<string, unknown>, { get: (own, key) => (key in own ? own[key as string] : key === "createLinearGradient" ? () => ({ addColorStop: jest.fn() }) : drawn), set: () => true });
    const canvas = jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(nothing as never);
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = () => Promise.resolve();
    window.matchMedia = (() => ({ matches: false })) as never;
    let first: FrameRequestCallback | null = null;
    const frames = jest.spyOn(window, "requestAnimationFrame").mockImplementation((call) => {
      first ??= call;
      return 1;
    });
    const way = wayOf(SAMPLE_VOYAGES.find((team) => team.id === "three")!, []);
    const view = render(<Flight way={way} trip={{ kind: "tour", from: 0, to: 1 }} stretch={stretchOf(3)} onDone={jest.fn()} />);
    await waitFor(() => expect(first).not.toBeNull());
    act(() => first!(performance.now() - 40));
    expect(drawn).toHaveBeenCalled();
    // Nothing is drawn while the tab is hidden, and it goes on when the tab is back.
    const asked = frames.mock.calls.length;
    const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(frames).toHaveBeenCalledTimes(asked);
    hidden.mockReturnValue(false);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(frames).toHaveBeenCalledTimes(asked + 1);
    hidden.mockRestore();
    view.unmount();
    canvas.mockRestore();
    frames.mockRestore();
    delete (window as Partial<Window>).matchMedia;
    HTMLImageElement.prototype.decode = decode;
  });

  it("cannot be scrolled out of its place while it flies", () => {
    // A box with hidden overflow still scrolls when something in it is brought into view.
    const css = readFileSync(join(__dirname, "../flight.module.css"), "utf8");
    expect(css.match(/^\.flight \{(.*)\}$/m)![1].match(/overflow: \w+/g)!.at(-1)).toBe("overflow: clip");
  });

  describe("the stops of a flight", () => {
    // With less motion (jsdom has no media queries) nothing flies: each stop is a still picture, one tap apart.
    const { decode } = HTMLImageElement.prototype;
    let canvas: jest.SpyInstance;
    beforeEach(() => {
      const nothing = new Proxy({ canvas: document.createElement("canvas"), measureText: () => ({ width: 80 }) } as Record<string, unknown>, { get: (own, key) => (key in own ? own[key as string] : jest.fn(() => ({ addColorStop: jest.fn() }))), set: () => true });
      canvas = jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(nothing as never);
      HTMLImageElement.prototype.decode = () => Promise.resolve();
    });
    afterEach(() => {
      canvas.mockRestore();
      HTMLImageElement.prototype.decode = decode;
    });
    /** The short words of a stop, without the whole story behind the button. */
    const at = async (name: string) => (await screen.findByRole("region", { name })).querySelector<HTMLElement>("#stop")!;
    const story = () => document.querySelector<HTMLElement>('[role="dialog"]')!;

    it("taking off, shows a skill and one thing to try at each planet, with the rest one tap away, then goes home", async () => {
      show(<FlyOn about={aboutSkills()} />);
      for (const n of FIRST_LOOP.planets) {
        const card = await at(PLANETS[n - 1].name);
        const { name, goal, tasks } = skillAt(n);
        expect(card).toHaveTextContent(name);
        expect(card).toHaveTextContent(tasks[0]);
        expect(card).not.toHaveTextContent(goal);
        expect(letters(card)).toBeLessThan(110);
        const { what, why, mentorAsks } = LIVE.find((skill) => skill.id === skillAt(n).id)!;
        for (const line of [what!, why, mentorAsks, goal, ...tasks, ...PLANETS[n - 1].know]) expect(story()).toHaveTextContent(line);
        expect(story()).not.toHaveTextContent(/ครั้งที่แล้ว|ได้เลเวล/);
        expect(screen.getByRole("button", { name: "บินต่อ" })).toHaveFocus();
        tap("บินต่อ");
      }
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/shift-high/voyage"));
    });

    it("at a planet it has been to, shows a harder thing, and behind the button what the mentor saw and how it went last time", async () => {
      as("three");
      show(<FlyOn />);
      const card = await at(PLANETS[4].name);
      expect(card).toHaveTextContent(PLANETS[4].deeper);
      for (const line of ["เอช ได้เลเวล 1 · พี่สมมติ 2 เห็นว่า", "นั่งดูเงียบๆ จนจบ ไม่บอกใบ้เลย", "พิมพ์เอง 9 ใบ"]) expect(story()).toHaveTextContent(line);
      tap("บินต่อ");
      expect(await at(PLANETS[5].name)).toHaveTextContent(PLANETS[5].first);
    });

    it("coming back, stops once with the guess next to what happened, and leads to the next question", async () => {
      as("one");
      show(<FlyOn />);
      const card = await at(PLANETS[4].name);
      const both = ["คนย้ายมาใหม่อยากได้แผนที่โรงเรียนในมือถือ", "ลองใช้ภาพแผนที่แล้วยังไปผิดตึก"];
      for (const line of both) expect(card).toHaveTextContent(line);
      for (const line of [...both, "มีใครเจอจริงไหม", "เพื่อนที่เพิ่งย้ายมาเทอมนี้", "ที่ขาดคือชื่อตึกในตาราง", "รอบนี้ 1 คน", "ยังไม่มีพี่ตอบ"]) expect(story()).toHaveTextContent(line);
      tap("เรายังไม่รู้อะไรอีก");
      expect(replace).toHaveBeenCalledWith("/shift-high/voyage/plan");
      cleanup();
      show(<PlanLoop />);
      expect(asked()).toContain("ข้อไหนที่เรายังเดาอยู่");
    });

    it("looking back from the map after a loop, stops the same way at the end, and skipping returns to the map", async () => {
      as("one");
      mockPath = "/shift-high/voyage/planets";
      const page = (inside: ReactNode) => <VoyageProvider>{inside}</VoyageProvider>;
      const view = render(page(<AllPlanets />));
      expect(screen.getByRole("link", { name: "บินดูเส้นทาง" })).toHaveAttribute("href", "/shift-high/voyage/fly");
      mockPath = "/shift-high/voyage/fly";
      view.rerender(page(<FlyOn />));
      expect(await at(PLANETS[4].name)).toHaveTextContent("ลองใช้ภาพแผนที่แล้วยังไปผิดตึก");
      expect(screen.getByRole("button", { name: "เรายังไม่รู้อะไรอีก" })).toHaveFocus();
      tap("ข้าม");
      expect(back).toHaveBeenCalledTimes(1);
      expect(replace).not.toHaveBeenCalled();
    });

    it("opens the whole story over the stop and closes back to it, with the focus where it was", async () => {
      show(<FlyOn about={aboutSkills()} />);
      await at(PLANETS[0].name);
      const button = screen.getByRole("button", { name: "อ่านเพิ่ม" });
      expect(story()).toHaveAttribute("inert");
      for (const close of [() => fireEvent.keyDown(window, { key: "Escape" }), () => tap("กลับไปที่ยาน"), () => window.history.back()]) {
        fireEvent.click(button);
        expect(story()).not.toHaveAttribute("inert");
        expect(screen.getByRole("button", { name: "กลับไปที่ยาน" })).toHaveFocus();
        act(close);
        await waitFor(() => expect(button).toHaveFocus());
        expect(story()).toHaveAttribute("inert");
      }
      expect(await at(PLANETS[0].name)).toBeInTheDocument();
      expect(replace).not.toHaveBeenCalled();
    });

    it("shows each skill as a picture in few words, with the full sentences folded away", () => {
      const about = aboutSkills();
      for (const { n } of PLANETS) {
        const { id, tasks } = skillAt(n);
        const view = show(<AboutIt team={SAMPLE_VOYAGES[0]} planet={n} about={about[id]} />);
        const words = Object.values(PICTURE_WORDS[id as PicturedSkill]).flatMap((one) => (typeof one === "string" ? [one] : Object.values<string>(one)));
        for (const line of [...words, ...tasks]) expect(view.getAllByText(line).length).toBeGreaterThan(0);
        const full = about[id] && view.getByText(about[id].why).closest("details");
        expect(full?.open ?? false).toBe(false);
        view.unmount();
      }
    });

    it("can be skipped at a stop", async () => {
      show(<FlyOn />);
      await at(PLANETS[0].name);
      tap("ข้าม");
      expect(replace).toHaveBeenCalledWith("/shift-high/voyage");
    });

    it("goes straight home when there is no loop to fly", () => {
      as("stuck");
      show(<FlyOn />);
      expect(replace).toHaveBeenCalledWith("/shift-high/voyage");
    });
  });

  it("links to the way with its stops from the map, already in the server's page, so a tap works before the code loads", () => {
    const page = document.createElement("div");
    page.innerHTML = renderToString(<VoyageProvider><AllPlanets /></VoyageProvider>);
    expect(within(page).getByRole("link", { name: "บินดูเส้นทาง" })).toHaveAttribute("href", "/shift-high/voyage/fly");
  });

  it("puts the black hole on the map only for a team that is in it", () => {
    as("stuck");
    show(<AllPlanets />);
    expect(screen.getByRole("link", { name: "หลุมดำ" })).toHaveAttribute("href", "/shift-high/voyage/hole");
  });

  it("brings the camera in on the way home from the map, sets it down after a flight, and leaves it still otherwise", () => {
    const at = (path: string) => {
      mockPath = path;
      view.rerender(<VoyageProvider><VoyageShell>x</VoyageShell></VoyageProvider>);
      return view.container.querySelector("main")!.getAttribute("data-camera");
    };
    const view = render(<VoyageProvider><VoyageShell>x</VoyageShell></VoyageProvider>);
    expect(at("/shift-high/voyage")).toBeNull();
    expect(at("/shift-high/voyage/planets")).toBeNull();
    expect(at("/shift-high/voyage")).toBe("in");
    expect(at("/shift-high/voyage/fly")).toBeNull();
    expect(at("/shift-high/voyage")).toBe("land");
    expect(at("/shift-high/voyage/log")).toBeNull();
    expect(at("/shift-high/voyage")).toBeNull();
  });

  it("moves the camera once after a finished loop, and not again on the way back", () => {
    as("three");
    const first = show(<VoyageHome />);
    expect(first.container.querySelector("[data-arriving]")).not.toBeNull();
    first.unmount();
    expect(show(<VoyageHome />).container.querySelector("[data-arriving]")).toBeNull();
  });

  it("shows what the team thinks now when a loop closes, then the way on", () => {
    as("one");
    show(<Landed />);
    expect(asked()).toBe("ที่ขาดคือชื่อตึกในตาราง ไม่ใช่แผนที่");
    expect(screen.getByRole("link", { name: "บินต่อ" })).toHaveAttribute("href", "/shift-high/voyage/fly");
  });

  it("starts loop 1 with only a captain, a guess, who and when to fill in", () => {
    show(<PlanLoop />);
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toHaveTextContent("กัปตัน");
    tap(/เอ/);
    tap("ต่อไป");
    expect(screen.getByText(VOYAGE_SAFETY.meet.hint).closest("summary")).not.toBeNull();
    tap(/^คนใกล้ตัว/);
    say("คนดูแลแปลงผัก");
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toHaveTextContent("ยังไม่ได้นัด");
    tap("ศ. 8 ม.ค.");
    expect(screen.getByRole("status")).toHaveTextContent("ไปหาคนดูแลแปลงผัก ศ. 8 ม.ค. ก่อนคลาสเสาร์");
    tap("ต่อไป");
    // The guess comes last, and is about the person just chosen.
    expect(asked()?.replace(/\u2060/g, "")).toBe("คิดว่าคนดูแลแปลงผักจะทำยังไงกับของเรา");
    say("ทุกคนลืมรดน้ำ");
    expect(asked()).toBe(FIRST_LOOP.question);
    tap("ออกบิน");
    expect(saved("new").loops[0]).toMatchObject({ way: "build", planets: [1, 3, 5], captains: ["เอ"], circle: "near", landing: null });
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

  it("goes on without a day while someone has not answered, and asks for it later", () => {
    window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify({ mineId: "new", drafts: { "plan:new:1:false": { captains: ["เอ"], circle: "near", role: "ครู", at: "day" } } }));
    const plan = show(<PlanLoop />);
    tap("ยังไม่ได้นัด");
    tap("ต่อไป");
    say("ลืม");
    tap("ออกบิน");
    expect(saved("new").loops[0].day).toBeNull();
    plan.unmount();
    show(<LoopPage />);
    expect(screen.queryByRole("link", { name: "ไปเจอมาแล้ว" })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "นัดได้แล้ว ใส่วัน" }));
    expect(JSON.parse(window.sessionStorage.getItem(VOYAGE_KEY)!).drafts["plan:new:1:true"].at).toBe("day");
  });

  it("does not close a loop on praise or on nobody, and says what to do next", () => {
    as("three");
    show(<LandLoop />);
    tap("มีแต่เรื่องที่เคยคุยไว้ก่อนหน้านี้");
    expect(screen.getByRole("status")).toHaveTextContent(NOT_YET.old);
    tap(/^เขาบอกว่าดี/);
    expect(screen.getByRole("status")).toHaveTextContent(NOT_YET.praise);
    tap(/^ยังไม่ได้เจอใคร/);
    expect(screen.getByRole("link", { name: "เปลี่ยนคน วัน หรือวิธี" })).toHaveAttribute("href", "/shift-high/voyage/plan");
    expect(saved("three").loops[3].landing).toBeNull();
    tap("เราเห็นเขาทำ");
    expect(asked()).toBe("ได้เจอกี่คน");
    tap("2");
    // What the team guessed sits right above what happened.
    expect(screen.getByText("ครูจะเปิดใช้เองวันจันทร์")).toBeInTheDocument();
    say("เปิดใช้เองตอนเช้า");
    say("เขาใช้เองได้แล้ว");
    tap("ปิดรอบที่ 4");
    expect(saved("three").loops[3].landing).toMatchObject({ people: 2, did: "เปิดใช้เองตอนเช้า", think: "เขาใช้เองได้แล้ว" });
  });

  it("does not let a team rewrite its guess once it has been there, here or through the plan", () => {
    as("three");
    const loop = show(<LoopPage />);
    fireEvent.click(screen.getByRole("link", { name: "ไปเจอมาแล้ว" }));
    expect(saved("three").loops[3].met).toBe(true);
    loop.unmount();
    const land = show(<LandLoop />);
    tap("เราเห็นเขาทำ");
    tap("1");
    say("เปิดใช้เองตอนเช้า");
    say("เขาใช้เองได้แล้ว");
    expect(screen.queryByRole("button", { name: /เราเดาว่า/ })).toBeNull();
    for (const name of [/เขาทำ/, /เราเลยคิดว่า/]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    land.unmount();
    show(<PlanLoop />);
    expect(screen.getByText("ครูจะเปิดใช้เองวันจันทร์").closest("button")).toBeNull();
    // Someone else: a new guess is asked for before the plan can be used.
    tap(/^ไปหา/);
    tap(/^โพสต์ถาม/);
    expect(asked()?.replace(/\u2060/g, "")).toMatch(/^คิดว่า|^เขาเป็นใคร/);
    expect(screen.queryByRole("button", { name: "ใช้แผนนี้" })).toBeNull();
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
    expect(screen.getByText("กัปตัน เอฟ").parentElement).toHaveTextContent("ชวนเพื่อนไปด้วย");
    expect(screen.getByText(PLANETS[4].deeper)).toBeInTheDocument();
    expect(screen.getByText(PLANETS[5].first)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(OPENERS.near.line))).toBeInTheDocument();
  });

  it("opens any planet on day one, with no lock and no pass", () => {
    const { container } = show(<PlanetPage n={7} />);
    expect(screen.getByText(PLANETS[6].first)).toBeInTheDocument();
    expect(inView(container)).not.toMatch(/ผ่าน|รอพี่|ล็อก/);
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

describe("meeting real people", () => {
  it("says to wait for a yes, and the mentor's tap turns it", () => {
    as("real");
    const team = show(<LoopPage />);
    expect(screen.getByText(OK_COPY.waiting)).toBeInTheDocument();
    team.unmount();
    const mentor = show(<MentorBrief id="real" />);
    tap(OK_COPY.yes);
    expect(saved("real").loops[0].okBy).toBe("พี่สมมติ 2");
    expect(screen.queryByText(OK_COPY.ask)).toBeNull();
    mentor.unmount();
    show(<LoopPage />);
    expect(screen.getByText(OK_COPY.given)).toBeInTheDocument();
  });

  it("keeps every rule one tap away, for meeting and for posting", () => {
    as("real");
    show(<LoopPage />);
    for (const { lines } of VOYAGE_SAFETY.groups) for (const line of lines) expect(screen.getByText(line).closest("details")).not.toBeNull();
  });

  it("lets a team that already met people skip our loop 1", () => {
    const home = show(<VoyageHome />);
    expect(screen.getByRole("link", { name: "คุยกับคนจริงมาแล้ว" })).toHaveAttribute("href", "/shift-high/voyage/before");
    home.unmount();
    const form = show(<BeforeLoop />);
    tap(/เจอเรื่องนี้ในงานจริง/);
    tap("ต่อไป");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    say("คนดูแลสวนของเทศบาล");
    say("รดเฉพาะแปลงที่สายยางถึง");
    say("ปัญหาคือน้ำไปไม่ถึง");
    expect(saved("new").before).toMatchObject({ circle: "work", role: "คนดูแลสวนของเทศบาล" });
    form.unmount();
    show(<PlanLoop />);
    tap(/^เอ/);
    tap("ต่อไป");
    expect(asked()).toContain("ข้อไหนที่เรายังเดาอยู่");
  });
});

describe("the mentor side", () => {
  it("says who to talk to first and folds the rest", () => {
    show(<MentorTeams />);
    expect(asked()).toBe("คุยกับ 4 ทีมนี้ก่อน");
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

  it("gives a level to several students at once, only with what the mentor saw, and the team reads it", () => {
    const view = show(<MentorBrief id="one" />);
    // Nothing more to fill in until a student is picked, and nothing has to be.
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "ส่งให้ทั้งทีม" })).toBeDisabled();
    tap("ซี");
    tap("ดี");
    // The skills of this loop's planets and the two of every loop.
    for (const name of ["หาคนที่ใช่มาคุย", "ทดสอบก่อนสร้าง", "ให้คนจริงลองใช้", "จับสมมติฐาน", "ช่วยทีมอื่น"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "สร้างด้วย AI" })).toBeNull();
    tap("ให้คนจริงลองใช้");
    tap(/^เลเวล 1/);
    tap("ส่งให้ทั้งทีม");
    expect(screen.getByRole("alert")).toHaveTextContent("เห็นน้องทำอะไร");
    expect(screen.getByRole("button", { name: "ส่งให้ทั้งทีม" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("พี่เห็นน้องทำอะไร"), { target: { value: "ยืนดูเฉยๆ จนเขาหาห้องเจอเอง" } });
    tap("ส่งให้ทั้งทีม");
    expect(saved("one").loops[0].replies[0]).toMatchObject({ text: "", level: { who: ["ซี", "ดี"], skill: "user-test", level: 1, saw: "ยืนดูเฉยๆ จนเขาหาห้องเจอเอง" } });
    view.unmount();
    window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify({ ...JSON.parse(window.sessionStorage.getItem(VOYAGE_KEY)!), mineId: "one" }));
    show(<VoyageLog />);
    expect(screen.getByText("ซี ดี ได้เลเวล 1 ให้คนจริงลองใช้")).toBeInTheDocument();
  });

  it("uses none of our own words for things", () => {
    const list = show(<MentorTeams />);
    expect(list.container).not.toHaveTextContent(/หลุมดำ|กัปตัน|บิน|ดาว/);
    list.unmount();
    for (const { id } of SAMPLE_VOYAGES) {
      const brief = show(<MentorBrief id={id} />);
      expect(brief.container).not.toHaveTextContent(/หลุมดำ|กัปตัน|กำลังบิน/);
      brief.unmount();
    }
  });
});
