import { act, fireEvent, render, screen } from "@testing-library/react";

import { INSTALL } from "../install/copy";
import {
  chromeIntentUrl,
  GATE_OFF_KEY,
  GATE_SKIP_KEY,
  GATE_SKIP_MS,
  gatePhone,
  homeLaunchUrl,
  installGate,
  isAndroidChrome,
  skipLeft,
  skippedWall,
  skipUrl,
  withoutSkip,
  type GateInput,
} from "../install/gate";
import { InstallGate, InstallGateSwitch } from "../install/InstallGate";
import { CAUGHT_PROMPT } from "../install/promptCatcher";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const ANDROID_TABLET = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SAMSUNG = "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36";
const ANDROID_WEBVIEW = "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
const INSTAGRAM_ANDROID = `${ANDROID_WEBVIEW} Instagram 360.0.0.0 Android`;
const DESKTOP_SITE = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

const BOTH = { android: true, ios: true };
const ANDROID_ONLY = { android: true, ios: false };

function gate(userAgent: string, over: Partial<GateInput> = {}) {
  return installGate({ userAgent, gateOff: false, skipped: false, staff: false, admin: false, flags: ANDROID_ONLY, ...over });
}

describe("gatePhone", () => {
  it.each([
    [ANDROID, "android"],
    [SAMSUNG, "android"],
    [ANDROID_WEBVIEW, "android"],
    [IPHONE, "ios"],
    [ANDROID_TABLET, null],
    [IPAD, null],
    [DESKTOP_SITE, null],
    [MAC, null],
    ["", null],
  ])("%s is %s", (ua, phone) => {
    expect(gatePhone(ua)).toBe(phone);
  });
});

describe("installGate", () => {
  it("walls an Android phone browser, in Chrome, Samsung Internet and an app's browser alike", () => {
    expect(gate(ANDROID)).toBe("android");
    expect(gate(SAMSUNG)).toBe("android");
    expect(gate(INSTAGRAM_ANDROID)).toBe("android");
    expect(gate(ANDROID, { src: "reminder" })).toBe("android");
  });

  it("never walls desktops, tablets or a phone asking for the desktop site", () => {
    expect(gate(MAC)).toBeNull();
    expect(gate(ANDROID_TABLET)).toBeNull();
    expect(gate(IPAD, { flags: BOTH })).toBeNull();
    expect(gate(DESKTOP_SITE)).toBeNull();
  });

  it("keeps iPhones off the wall until the iOS flag is on", () => {
    expect(gate(IPHONE)).toBeNull();
    expect(gate(IPHONE, { flags: BOTH })).toBe("ios");
  });

  it("turns off entirely with the kill switch", () => {
    expect(gate(ANDROID, { flags: { android: false, ios: false } })).toBeNull();
  });

  it("lets the home-screen launch in (src=home, the manifest's start_url)", () => {
    expect(gate(ANDROID, { src: "home" })).toBeNull();
    expect(gate(ANDROID, { src: ["home", "home"] })).toBe("android");
  });

  it("exempts staff, admins and ?gate=off (remembered), and ?gate=on brings it back", () => {
    expect(gate(ANDROID, { staff: true })).toBeNull();
    expect(gate(ANDROID, { admin: true })).toBeNull();
    expect(gate(ANDROID, { gate: "off" })).toBeNull();
    expect(gate(ANDROID, { gateOff: true })).toBeNull();
    expect(gate(ANDROID, { gateOff: true, gate: "on" })).toBe("android");
    expect(gate(ANDROID, { gate: "maybe" })).toBe("android");
  });

  it("lets a student past for the day with ?gate=skip and its cookie, and ?gate=on brings the wall back", () => {
    expect(gate(ANDROID, { gate: "skip" })).toBeNull();
    expect(gate(ANDROID, { skipped: true })).toBeNull();
    expect(gate(IPHONE, { skipped: true, flags: BOTH })).toBeNull();
    expect(gate(ANDROID, { skipped: true, gate: "on" })).toBe("android");
    expect(gate(ANDROID, { gate: ["skip"] })).toBe("android");
  });

  it("keeps the staff flag working on its own, next to a skip", () => {
    expect(gate(ANDROID, { gateOff: true, skipped: false })).toBeNull();
    expect(gate(ANDROID, { gateOff: true, skipped: true })).toBeNull();
    expect(gate(ANDROID, { gateOff: true, skipped: true, gate: "on" })).toBe("android");
  });
});

describe("skippedWall", () => {
  const input = (over: Partial<GateInput> = {}): GateInput => ({
    userAgent: ANDROID,
    gate: "skip",
    gateOff: false,
    skipped: false,
    staff: false,
    admin: false,
    flags: ANDROID_ONLY,
    ...over,
  });

  it("counts a ?gate=skip open as a skip of the wall it stepped past", () => {
    expect(skippedWall(input())).toBe("android");
    // The link's tap wrote the cookie a moment before this open: still one skip.
    expect(skippedWall(input({ skipped: true }))).toBe("android");
    expect(skippedWall(input({ userAgent: IPHONE, flags: BOTH }))).toBe("ios");
  });

  it("counts nothing where there was no wall to skip", () => {
    expect(skippedWall(input({ gate: undefined }))).toBeNull();
    expect(skippedWall(input({ gate: "off" }))).toBeNull();
    expect(skippedWall(input({ staff: true }))).toBeNull();
    expect(skippedWall(input({ gateOff: true }))).toBeNull();
    expect(skippedWall(input({ src: "home" }))).toBeNull();
    expect(skippedWall(input({ userAgent: MAC }))).toBeNull();
    expect(skippedWall(input({ userAgent: IPHONE }))).toBeNull();
  });
});

describe("skipLeft", () => {
  const now = Date.UTC(2026, 11, 1, 12);

  it("is what is left of the day, and nothing once it has run out", () => {
    expect(skipLeft(String(now + GATE_SKIP_MS), now)).toBe(GATE_SKIP_MS);
    expect(skipLeft(String(now + 60_000), now)).toBe(60_000);
    expect(skipLeft(String(now), now)).toBe(0);
    expect(skipLeft(String(now - 1), now)).toBe(0);
  });

  it("reads nothing from a missing or broken value, and never more than a day", () => {
    expect(skipLeft(null, now)).toBe(0);
    expect(skipLeft("", now)).toBe(0);
    expect(skipLeft("soon", now)).toBe(0);
    expect(skipLeft(String(now + 7 * GATE_SKIP_MS), now)).toBe(GATE_SKIP_MS);
  });
});

describe("skipUrl and withoutSkip", () => {
  it("opens the same deep link past the wall, and takes the skip back off after", () => {
    expect(skipUrl("https://x.org/shift/island?do=today&src=reminder")).toBe("/shift/island?do=today&src=reminder&gate=skip");
    expect(skipUrl("https://x.org/shift/island?gate=on")).toBe("/shift/island?gate=skip");
    expect(withoutSkip("https://x.org/shift/island?do=today&gate=skip")).toBe("/shift/island?do=today");
    expect(withoutSkip("https://x.org/shift/island?gate=off")).toBeNull();
    expect(withoutSkip("https://x.org/shift/island")).toBeNull();
  });
});

describe("isAndroidChrome", () => {
  it("tells Chrome from other Android browsers and app webviews", () => {
    expect(isAndroidChrome(ANDROID)).toBe(true);
    expect(isAndroidChrome(SAMSUNG)).toBe(false);
    expect(isAndroidChrome(ANDROID_WEBVIEW)).toBe(false);
    expect(isAndroidChrome(IPHONE)).toBe(false);
  });
});

describe("chromeIntentUrl", () => {
  it("opens the same address in Chrome, falling back to the address itself", () => {
    const href = "https://www.passionseed.org/shift/island?do=today&src=reminder";
    expect(chromeIntentUrl(href)).toBe(
      "intent://www.passionseed.org/shift/island?do=today&src=reminder#Intent;scheme=https;package=com.android.chrome;" +
        `S.browser_fallback_url=${encodeURIComponent(href)};end`,
    );
  });

  it("refuses anything but https", () => {
    expect(chromeIntentUrl("http://localhost:3000/shift/island")).toBeNull();
    expect(chromeIntentUrl("javascript:alert(1)")).toBeNull();
    expect(chromeIntentUrl("not a url")).toBeNull();
  });
});

describe("homeLaunchUrl", () => {
  it("keeps the deep link, marks it a home launch and drops ?gate=", () => {
    expect(homeLaunchUrl("https://x.org/shift/island?at=board&src=link&gate=on")).toBe("/shift/island?at=board&src=home");
    expect(homeLaunchUrl("https://x.org/shift/island")).toBe("/shift/island?src=home");
  });
});

describe("the wall's words", () => {
  it("use no em dashes or guilt words", () => {
    const words = [JSON.stringify(INSTALL.gate), INSTALL.gate.installed.body("เกาะ SHIFT")].join(" ");
    expect(words).not.toMatch(/[—–]/);
    expect(words).not.toMatch(/ต้อง|ห้าม|พลาด|น้อง|เด็ก/);
  });
});

describe("InstallGate", () => {
  const realUA = navigator.userAgent;
  const setUA = (ua: string) => Object.defineProperty(window.navigator, "userAgent", { configurable: true, value: ua });
  const setStandalone = (on: boolean) => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({ matches: on && query.includes("standalone"), media: query }));
  };

  const clearCookies = () => {
    for (const name of ["shift_island_gate", "shift_island_gate_skip"]) {
      document.cookie = `${name}=; Path=/shift/island; Max-Age=0`;
    }
  };

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearCookies();
    window.history.replaceState(null, "", "/shift/island?do=today");
    delete (window as unknown as Record<string, unknown>)[CAUGHT_PROMPT];
    setStandalone(false);
    setUA(ANDROID);
  });

  afterEach(() => setUA(realUA));

  function fakePrompt(outcome: "accepted" | "dismissed") {
    const event = new Event("beforeinstallprompt") as Event & { prompt: jest.Mock; userChoice: Promise<{ outcome: string }> };
    event.prompt = jest.fn().mockResolvedValue(undefined);
    event.userChoice = Promise.resolve({ outcome });
    return event;
  }

  it("shows the menu steps with a picture when Chrome has not offered its prompt", () => {
    render(<InstallGate platform="android" />);
    expect(screen.getByRole("heading", { name: INSTALL.gate.heading })).toBeTruthy();
    expect(screen.getByText(INSTALL.gate.menuLead)).toBeTruthy();
    expect(screen.getByText(INSTALL.android.steps[0])).toBeTruthy();
    expect(screen.queryByRole("button", { name: INSTALL.gate.install })).toBeNull();
  });

  it("puts one install button on Chrome's prompt, then says to open it from the icon", async () => {
    render(<InstallGate platform="android" />);
    const event = fakePrompt("accepted");
    act(() => {
      window.dispatchEvent(event);
    });
    fireEvent.click(screen.getByRole("button", { name: INSTALL.gate.install }));
    expect(await screen.findByRole("heading", { name: INSTALL.gate.installed.heading })).toBeTruthy();
    expect(event.prompt).toHaveBeenCalled();
  });

  it("picks up a prompt Chrome fired before the wall hydrated", () => {
    (window as unknown as Record<string, unknown>)[CAUGHT_PROMPT] = fakePrompt("dismissed");
    render(<InstallGate platform="android" />);
    expect(screen.getByRole("button", { name: INSTALL.gate.install })).toBeTruthy();
  });

  it("says to open it from the icon once Android reports the install", () => {
    render(<InstallGate platform="android" />);
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(screen.getByRole("heading", { name: INSTALL.gate.installed.heading })).toBeTruthy();
  });

  it("offers Chrome (an intent link) and the copy link inside an app's browser", () => {
    setUA(INSTAGRAM_ANDROID);
    render(<InstallGate platform="android" />);
    expect(screen.getByRole("heading", { name: INSTALL.gate.inApp.heading })).toBeTruthy();
    expect(screen.getByRole("button", { name: INSTALL.copy })).toBeTruthy();
    // jsdom serves http://localhost, so no intent link is built there.
    expect(screen.queryByRole("link", { name: INSTALL.gate.inApp.open })).toBeNull();
  });

  it("shows Share then Add to Home Screen when the iOS wall is on", () => {
    setUA(IPHONE);
    render(<InstallGate platform="ios" />);
    expect(screen.getByText(INSTALL.ios.steps[0])).toBeTruthy();
  });

  it("does not wall a browser that was let past with ?gate=off, reloading once", () => {
    window.localStorage.setItem(GATE_OFF_KEY, "off");
    const { container } = render(<InstallGate platform="android" />);
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
    // The cookie is scoped to /shift/island, which jsdom's page is not on: the once-per-tab mark shows the reload.
    expect(window.sessionStorage.getItem("shift-island:gate-reloaded")).toBe("1");
  });

  it("offers a quiet way into the island in this browser on every wall screen, under the install", () => {
    const skipLink = () => screen.getByRole("link", { name: INSTALL.gate.skip });
    const { unmount } = render(<InstallGate platform="android" />);
    expect(skipLink().getAttribute("href")).toBe("/shift/island?do=today&gate=skip");
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(skipLink()).toBeTruthy();
    unmount();

    setUA(INSTAGRAM_ANDROID);
    const inApp = render(<InstallGate platform="android" />);
    expect(skipLink()).toBeTruthy();
    inApp.unmount();

    setUA(IPHONE);
    render(<InstallGate platform="ios" />);
    expect(skipLink()).toBeTruthy();
  });

  it("keeps the install button first and the skip last", () => {
    render(<InstallGate platform="android" />);
    act(() => {
      window.dispatchEvent(fakePrompt("dismissed"));
    });
    const install = screen.getByRole("button", { name: INSTALL.gate.install });
    const skip = screen.getByRole("link", { name: INSTALL.gate.skip });
    expect(install.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(skip.parentElement?.lastElementChild).toBe(skip);
  });

  it("remembers the skip for a day, in localStorage and the cookie the server reads", () => {
    const now = Date.now();
    render(<InstallGate platform="android" />);
    const stopNavigation = (event: Event) => event.preventDefault();
    window.addEventListener("click", stopNavigation);
    fireEvent.click(screen.getByRole("link", { name: INSTALL.gate.skip }));
    window.removeEventListener("click", stopNavigation);
    const end = Number(window.localStorage.getItem(GATE_SKIP_KEY));
    expect(end - now).toBeGreaterThanOrEqual(GATE_SKIP_MS);
    expect(end - now).toBeLessThan(GATE_SKIP_MS + 5_000);
    expect(document.cookie).toContain("shift_island_gate_skip=skip");
    // Separate from the staff flag.
    expect(window.localStorage.getItem(GATE_OFF_KEY)).toBeNull();
  });

  it("writes a missing skip cookie again within its day, reloading once", () => {
    window.localStorage.setItem(GATE_SKIP_KEY, String(Date.now() + 60 * 60 * 1000));
    const { container } = render(<InstallGate platform="android" />);
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(document.cookie).toContain("shift_island_gate_skip=skip");
    expect(window.sessionStorage.getItem("shift-island:gate-reloaded")).toBe("1");
  });

  it("shows the wall again once the skip has run out, and clears it", () => {
    window.localStorage.setItem(GATE_SKIP_KEY, String(Date.now() - 1));
    render(<InstallGate platform="android" />);
    expect(screen.getByRole("heading", { name: INSTALL.gate.heading })).toBeTruthy();
    expect(window.localStorage.getItem(GATE_SKIP_KEY)).toBeNull();
    expect(document.cookie).not.toContain("shift_island_gate_skip");
    expect(window.sessionStorage.getItem("shift-island:gate-reloaded")).toBeNull();
  });

  it("clears a skip with ?gate=on, as it does the staff flag", () => {
    window.localStorage.setItem(GATE_SKIP_KEY, String(Date.now() + 60 * 60 * 1000));
    window.localStorage.setItem(GATE_OFF_KEY, "off");
    window.history.replaceState(null, "", "/shift/island?gate=on");
    render(<InstallGate platform="android" />);
    expect(screen.getByRole("heading", { name: INSTALL.gate.heading })).toBeTruthy();
    expect(window.localStorage.getItem(GATE_SKIP_KEY)).toBeNull();
    expect(window.localStorage.getItem(GATE_OFF_KEY)).toBeNull();
  });

  it("shows nothing while it hands an installed app's link back to the island", () => {
    // jsdom cannot navigate: it reports that on the console.
    jest.spyOn(console, "error").mockImplementation(() => {});
    setStandalone(true);
    const { container } = render(<InstallGate platform="android" />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });
});

describe("InstallGateSwitch", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/shift/island");
  });

  it("takes ?gate=skip off the address once the island is open, so a reload is not a second skip", () => {
    window.history.replaceState(null, "", "/shift/island?do=today&gate=skip");
    render(<InstallGateSwitch value="skip" />);
    expect(window.location.pathname + window.location.search).toBe("/shift/island?do=today");
    expect(window.localStorage.getItem(GATE_OFF_KEY)).toBeNull();
  });

  it("still writes the staff flag down for ?gate=off and leaves the address alone", () => {
    window.history.replaceState(null, "", "/shift/island?gate=off");
    render(<InstallGateSwitch value="off" />);
    expect(window.localStorage.getItem(GATE_OFF_KEY)).toBe("off");
    expect(document.cookie).toContain("shift_island_gate=off");
    expect(window.location.search).toBe("?gate=off");
  });
});
