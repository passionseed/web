import { act, fireEvent, render, screen } from "@testing-library/react";

import { INSTALL } from "../install/copy";
import { INSTALL_NUDGE_KEY, InstallNudge, SETTLE_MS } from "../install/InstallNudge";
import { signalInstallMoment } from "../install/installMoment";
import { installWay } from "../install/platform";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const ANDROID_WEBVIEW = "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
const DISCORD_IOS = `${IPHONE} Discord/250.0`;
const INSTAGRAM = `${IPHONE} Instagram 360.0.0`;
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

describe("installWay", () => {
  const env = (userAgent: string, over: Partial<Parameters<typeof installWay>[0]> = {}) =>
    installWay({ userAgent, standalone: false, canPrompt: false, ...over });

  it("never nudges a phone already running the island from its home screen", () => {
    expect(env(IPHONE, { standalone: true })).toBe("installed");
    expect(env(ANDROID, { standalone: true, canPrompt: true })).toBe("installed");
  });

  it("sends an app's own browser to Safari or Chrome first", () => {
    expect(env(DISCORD_IOS)).toBe("in_app");
    expect(env(INSTAGRAM)).toBe("in_app");
    expect(env(ANDROID_WEBVIEW, { canPrompt: true })).toBe("in_app");
  });

  it("uses Chrome's prompt where it has one, the menu where it does not", () => {
    expect(env(ANDROID, { canPrompt: true })).toBe("prompt");
    expect(env(ANDROID)).toBe("android");
  });

  it("shows Share then Add to Home Screen on iOS, iPadOS included", () => {
    expect(env(IPHONE)).toBe("ios");
    expect(env(DESKTOP, { maxTouchPoints: 5 })).toBe("ios");
  });

  it("offers nothing on a desktop browser without a prompt", () => {
    expect(env(DESKTOP)).toBe("none");
  });
});

describe("InstallNudge", () => {
  const realUA = navigator.userAgent;
  const setUA = (ua: string) => Object.defineProperty(window.navigator, "userAgent", { configurable: true, value: ua });
  const settle = () => act(() => jest.advanceTimersByTime(SETTLE_MS + 500));
  const nudge = () => screen.queryByRole("region", { name: INSTALL.title });

  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({ matches: false, media: query }));
    setUA(IPHONE);
  });

  afterEach(() => {
    jest.useRealTimers();
    setUA(realUA);
    window.localStorage.clear();
  });

  it("never shows on load, only after a win, and not while a sheet is open", () => {
    render(<InstallNudge />);
    settle();
    expect(nudge()).toBeNull();
    const sheet = document.createElement("div");
    sheet.setAttribute("role", "dialog");
    document.body.appendChild(sheet);
    act(() => signalInstallMoment());
    settle();
    expect(nudge()).toBeNull();
    sheet.remove();
    settle();
    expect(nudge()).not.toBeNull();
  });

  it("on iOS: two steps, Share then Add to Home Screen, and a link to copy for Safari", () => {
    render(<InstallNudge />);
    act(() => signalInstallMoment());
    settle();
    const card = nudge() as HTMLElement;
    expect(card).toHaveTextContent(INSTALL.ios.steps[0]);
    expect(card).toHaveTextContent(INSTALL.ios.steps[1]);
    expect(screen.getByRole("button", { name: INSTALL.copy })).toBeInTheDocument();
  });

  it("inside Discord's browser: open in Safari or Chrome, with the door's link to copy", async () => {
    setUA(DISCORD_IOS);
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<InstallNudge />);
    act(() => signalInstallMoment());
    settle();
    expect(nudge()).toHaveTextContent(INSTALL.inApp.body);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: INSTALL.copy }));
    });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/shift/island?at=door`);
    expect(screen.getByRole("button", { name: INSTALL.copied })).toBeInTheDocument();
  });

  it("on Android Chrome: keeps the browser's prompt for the moment and opens it from the button", async () => {
    setUA(ANDROID);
    render(<InstallNudge />);
    const promptEvent = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: jest.fn().mockResolvedValue(undefined),
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    });
    act(() => {
      window.dispatchEvent(promptEvent);
    });
    expect(promptEvent.defaultPrevented).toBe(true);
    act(() => signalInstallMoment());
    settle();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: INSTALL.install }));
    });
    expect(promptEvent.prompt).toHaveBeenCalledTimes(1);
    expect(nudge()).toBeNull();
    expect(window.localStorage.getItem(INSTALL_NUDGE_KEY)).toBe("installed");
  });

  it("remembers a dismissal and never asks again on this browser", () => {
    const { unmount } = render(<InstallNudge />);
    act(() => signalInstallMoment());
    settle();
    fireEvent.click(screen.getByRole("button", { name: INSTALL.later }));
    expect(nudge()).toBeNull();
    expect(window.localStorage.getItem(INSTALL_NUDGE_KEY)).toBe("dismissed");
    unmount();
    render(<InstallNudge />);
    act(() => signalInstallMoment());
    settle();
    expect(nudge()).toBeNull();
  });

  it("stays away from a phone already running the island from its home screen", () => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({ matches: query.includes("standalone"), media: query }));
    render(<InstallNudge />);
    act(() => signalInstallMoment());
    settle();
    expect(nudge()).toBeNull();
  });

  it("uses no em dashes in its words", () => {
    expect(JSON.stringify(INSTALL)).not.toMatch(/—/);
  });
});
