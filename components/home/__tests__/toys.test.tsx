/** @jest-environment jsdom */
import { act, fireEvent, render, screen } from "@testing-library/react";

import { HOME_HERO, HOME_LOOP } from "@/lib/content/home";
import { HOME_WINNERS, winnerHref } from "@/lib/content/home-winners";
import { CertificatePile } from "../CertificatePile";
import { LoopToy } from "../LoopToy";
import { WinnerTv } from "../WinnerTv";

describe("CertificatePile", () => {
  it("links to the project once every certificate is off", () => {
    const winner = HOME_WINNERS[7];
    render(<CertificatePile winner={winner} />);
    expect(screen.queryByRole("link")).toBeNull();
    for (let i = 0; i < HOME_HERO.certificates.length; i++) fireEvent.click(screen.getByRole("button"));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link").getAttribute("href")).toBe(winnerHref(winner));
  });
});

describe("CertificatePile, dragged", () => {
  const drag = (end: "pointerUp" | "pointerCancel", init: { button?: number } = {}) => {
    const pile = screen.getByRole("button");
    pile.setPointerCapture = () => {};
    const at = (clientX: number) => ({ clientX, isPrimary: true, button: 0, ...init });
    fireEvent.pointerDown(pile, at(0));
    fireEvent.pointerMove(pile, at(80));
    fireEvent[end](pile, at(80));
  };
  const left = () => screen.queryByRole("button")?.getAttribute("aria-label")?.match(/\d/)?.[0];

  beforeAll(() => {
    // jsdom has no PointerEvent: a mouse event with isPrimary is all the pile reads.
    class FakePointer extends MouseEvent {
      isPrimary: boolean;
      constructor(type: string, init: MouseEventInit & { isPrimary?: boolean } = {}) {
        super(type, init);
        this.isPrimary = init.isPrimary ?? false;
      }
    }
    Object.assign(window, { PointerEvent: FakePointer });
  });
  beforeEach(() => void render(<CertificatePile winner={HOME_WINNERS[7]} />));

  it("throws one, and the click a drag ends in throws no second", () => {
    drag("pointerUp");
    fireEvent.click(screen.getByRole("button"), { detail: 1 });
    expect(left()).toBe("2");
  });

  it("keeps the certificate when the touch becomes a page scroll", () => {
    drag("pointerCancel");
    expect(left()).toBe("3");
  });

  it("ignores the right mouse button, and the keyboard still works after", () => {
    drag("pointerUp", { button: 2 });
    expect(left()).toBe("3");
    fireEvent.click(screen.getByRole("button"), { detail: 0 });
    expect(left()).toBe("2");
  });
});

describe("WinnerTv", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    HTMLImageElement.prototype.decode = () => Promise.reject(new Error("offline"));
  });
  afterEach(() => jest.useRealTimers());

  it("ends on the last channel pressed, even when a picture fails to load", async () => {
    render(<WinnerTv winners={HOME_WINNERS} />);
    const keys = screen.getAllByRole("radio");
    fireEvent.click(keys[3]);
    fireEvent.click(keys[5]);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByRole("heading").textContent).toBe(HOME_WINNERS[5].project);
    for (const link of screen.getAllByRole("link")) expect(link.getAttribute("href")).toBe(winnerHref(HOME_WINNERS[5]));
  });
});

describe("LoopToy", () => {
  it("goes round to Demo Day, then starts again", () => {
    render(<LoopToy />);
    const press = () => fireEvent.click(screen.getByRole("button"));
    for (let i = 1; i < HOME_LOOP.steps.length; i++) press();
    expect(screen.getByText("DEMO DAY")).toBeTruthy();
    press();
    expect(screen.queryByText("DEMO DAY")).toBeNull();
    expect(screen.getByRole("button").textContent).toBe(HOME_LOOP.buttons[0]);
  });
});
