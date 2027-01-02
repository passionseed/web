import { act, render } from "@testing-library/react";

import { LoginSky } from "@/components/auth/LoginSky";
import { EARLY_TAP } from "@/lib/auth/earlyTap";
import { isGraphicsChip, QUIET_MS } from "@/lib/auth/loginSky";

jest.mock("next/dynamic", () => () => () => <div data-testid="globe" />);

let chip = "ANGLE (Apple, ANGLE Metal Renderer: Apple M1)";
const probes = jest.fn();
class FakeWorker {
  onmessage: ((event: { data: string }) => void) | null = null;
  constructor() {
    probes();
    setTimeout(() => this.onmessage?.({ data: chip }), 10);
  }
  terminate() {}
}
const hint = (name: string, value: unknown) => Object.defineProperty(navigator, name, { value, configurable: true });
const reduceMotion = (matches: boolean) => void (window.matchMedia = (() => ({ matches })) as never);

beforeEach(() => {
  jest.useFakeTimers();
  chip = "ANGLE (Apple, ANGLE Metal Renderer: Apple M1)";
  Object.assign(window, { Worker: FakeWorker });
  Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
  hint("deviceMemory", 8);
  hint("hardwareConcurrency", 8);
  hint("connection", undefined);
  reduceMotion(false);
});
afterEach(() => jest.useRealTimers());

const show = () => render(<LoginSky><button>เข้า</button></LoginSky>);
const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const globe = () => document.querySelector('[data-testid="globe"]');

it("paints the picture first and starts the planet only after a quiet while", async () => {
  show();
  expect(document.querySelector("img")).toHaveAttribute("src", "/login/planet-tall.webp");
  await pass(QUIET_MS - 1);
  expect(globe()).toBeNull();
  await pass(50);
  expect(globe()).not.toBeNull();
});

it.each(["pointerdown", "touchstart", "keydown", "focusin"])("never starts after a %s", async (type) => {
  show();
  window.dispatchEvent(new Event(type));
  await pass(QUIET_MS * 5);
  expect(globe()).toBeNull();
  expect(probes).not.toHaveBeenCalled();
});

it("does not start when the tap comes while the graphics are being checked", async () => {
  show();
  await pass(QUIET_MS + 5);
  expect(probes).toHaveBeenCalled();
  window.dispatchEvent(new Event("pointerdown"));
  await pass(1000);
  expect(globe()).toBeNull();
});

it("leaves at the first tap once it runs", async () => {
  show();
  await pass(QUIET_MS + 50);
  act(() => void window.dispatchEvent(new Event("pointerdown")));
  expect(globe()).toBeNull();
});

it.each([
  ["reduced motion", () => reduceMotion(true)],
  ["Save-Data", () => hint("connection", { saveData: true })],
  ["little memory", () => hint("deviceMemory", 4)],
  ["few cores", () => hint("hardwareConcurrency", 2)],
])("keeps the picture, without checking the graphics, for %s", async (_, weaken) => {
  weaken();
  show();
  await pass(QUIET_MS * 5);
  expect(globe()).toBeNull();
  expect(probes).not.toHaveBeenCalled();
});

it("keeps the picture without a graphics chip", async () => {
  chip = "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)";
  show();
  await pass(QUIET_MS * 5);
  expect(globe()).toBeNull();
  for (const name of ["", "llvmpipe (LLVM 15)", "Microsoft Basic Render Driver"]) expect(isGraphicsChip(name)).toBe(false);
  expect(isGraphicsChip("Adreno (TM) 619")).toBe(true);
});

it("shows an early tap registered before React runs, and undoes it on Back", () => {
  document.body.innerHTML = `<form data-sign-in aria-busy="false"><button name="provider" value="google">G</button></form>`;
  new Function(EARLY_TAP)();
  const form = document.querySelector("form")!;
  const button = document.querySelector("button")!;
  form.dispatchEvent(Object.assign(new Event("submit"), { submitter: button }));
  expect(form).toHaveAttribute("aria-busy", "true");
  expect(button).toHaveAttribute("data-going", "true");
  window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  expect(form).toHaveAttribute("aria-busy", "false");
  expect(button).not.toHaveAttribute("data-going");
});
