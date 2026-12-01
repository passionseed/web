"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, EllipsisVertical, ExternalLink, Share, SquarePlus } from "lucide-react";

import { GATE } from "../copy";
import { GateCard } from "../IslandGate";
import island from "../island.module.css";
import { INSTALL } from "./copy";
import {
  chromeIntentUrl,
  GATE_OFF_COOKIE,
  GATE_OFF_KEY,
  GATE_PARAM,
  homeLaunchUrl,
  inAppBrowser,
  isAndroidChrome,
  type GatePlatform,
} from "./gate";
import styles from "./install.module.css";
import wall from "./gate.module.css";
import { CAUGHT_PROMPT, CAUGHT_INSTALLED, type InstallPromptEvent } from "./promptCatcher";

const YEAR_SECONDS = 60 * 60 * 24 * 365;

function standalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function storedOff(): boolean {
  try {
    return window.localStorage.getItem(GATE_OFF_KEY) === "off";
  } catch {
    return false;
  }
}

/** `?gate=off` (staff): remembered in localStorage and a cookie the server reads. `?gate=on` forgets it. */
export function rememberGate(value: "off" | "on"): void {
  try {
    if (value === "off") window.localStorage.setItem(GATE_OFF_KEY, "off");
    else window.localStorage.removeItem(GATE_OFF_KEY);
  } catch {
    // Private mode: the cookie still carries it.
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    value === "off"
      ? `${GATE_OFF_COOKIE}=off; Path=/shift/island; Max-Age=${YEAR_SECONDS}; SameSite=Lax${secure}`
      : `${GATE_OFF_COOKIE}=; Path=/shift/island; Max-Age=0; SameSite=Lax${secure}`;
}

/** One reload per tab for the remembered `?gate=off`, so a browser that drops the cookie never loops. */
const RELOADED_KEY = "shift-island:gate-reloaded";

function reloadOnce(): boolean {
  try {
    if (window.sessionStorage.getItem(RELOADED_KEY) === "1") return false;
    window.sessionStorage.setItem(RELOADED_KEY, "1");
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** Mounted beside the island when the link says `?gate=off` or `?gate=on`: writes it down, shows nothing. */
export function InstallGateSwitch({ value }: { value: unknown }) {
  useEffect(() => {
    if (value === "off" || value === "on") rememberGate(value);
  }, [value]);
  return null;
}

type Screen = "checking" | "install" | "in_app" | "installed";

/**
 * The install wall (rule: ./gate.ts), in place of the island on a phone
 * browser. Android: one "install" button on Chrome's own prompt, the
 * browser menu with a picture when there is no prompt, "open in Chrome"
 * from an app's browser. After the install: "open it from the icon".
 * Found running inside the installed app (a link Android opened there), it
 * reloads the page as a home launch and the island opens.
 */
export function InstallGate({ platform }: { platform: GatePlatform }) {
  const prompt = useRef<InstallPromptEvent | null>(null);
  const [screen, setScreen] = useState<Screen>("checking");
  const [canPrompt, setCanPrompt] = useState(false);
  const [href, setHref] = useState<string | null>(null);
  const [userAgent, setUserAgent] = useState("");
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (standalone() && params.get("src") !== "home") {
      window.location.replace(homeLaunchUrl(window.location.href));
      return;
    }
    if (params.get(GATE_PARAM) === "on") {
      rememberGate("on");
    } else if (storedOff()) {
      // The cookie went missing but this browser was let past: write it again and come back in.
      rememberGate("off");
      if (reloadOnce()) return;
    }
    const caught = window as unknown as Record<string, unknown>;
    if (caught[CAUGHT_PROMPT]) {
      prompt.current = caught[CAUGHT_PROMPT] as InstallPromptEvent;
      setCanPrompt(true);
    }
    const ua = navigator.userAgent;
    setUserAgent(ua);
    setHref(window.location.href);
    setScreen(caught[CAUGHT_INSTALLED] ? "installed" : inAppBrowser(ua) ? "in_app" : "install");

    const onPrompt = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallPromptEvent;
      setCanPrompt(true);
    };
    const onInstalled = () => setScreen("installed");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // The first paint (and a reload on its way): the night sky only, no flash of the wall.
  if (screen === "checking") return <div className={wall.blank} aria-busy="true" />;

  async function install() {
    const event = prompt.current;
    if (!event) return;
    prompt.current = null;
    setCanPrompt(false);
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === "accepted") setScreen("installed");
    } catch {
      // The prompt went away: the menu steps stay on screen.
    }
  }

  async function copyLink() {
    const link = href ? stripGate(href) : null;
    try {
      if (!link) throw new Error("no link");
      await navigator.clipboard.writeText(link);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }

  const copyButton = (
    <button type="button" className={`${island.quietButton} ${styles.copy}`} onClick={() => void copyLink()}>
      <Copy className={styles.icon} aria-hidden="true" />
      <span>{copied === "copied" ? INSTALL.copied : INSTALL.copy}</span>
    </button>
  );
  const copyFailed =
    copied === "failed" ? (
      <p className={island.hint} role="status">
        {INSTALL.copyFailed}
      </p>
    ) : null;
  const intent = platform === "android" && href ? chromeIntentUrl(stripGate(href)) : null;
  const openInChrome = intent ? (
    <a href={intent} className={`ei-button-dawn ${island.primary}`}>
      <ExternalLink className={styles.icon} aria-hidden="true" />
      <span>{INSTALL.gate.inApp.open}</span>
    </a>
  ) : null;

  if (screen === "installed") {
    return <GateCard heading={INSTALL.gate.installed.heading} body={INSTALL.gate.installed.body(GATE.signedOut.heading)} />;
  }

  if (screen === "in_app") {
    if (platform === "ios") {
      return (
        <GateCard heading={INSTALL.gate.ios.inAppHeading} body={INSTALL.inApp.body}>
          {copyButton}
          {copyFailed}
        </GateCard>
      );
    }
    return (
      <GateCard heading={INSTALL.gate.inApp.heading} body={INSTALL.gate.inApp.body} fine={INSTALL.gate.inApp.copyHint}>
        {openInChrome}
        {copyButton}
        {copyFailed}
      </GateCard>
    );
  }

  if (platform === "ios") {
    return (
      <GateCard heading={INSTALL.gate.heading} body={INSTALL.gate.body} fine={INSTALL.ios.fromApp}>
        <ol className={styles.steps}>
          <Step icon={<Share className={styles.stepIcon} />} text={INSTALL.ios.steps[0]} />
          <Step icon={<SquarePlus className={styles.stepIcon} />} text={INSTALL.ios.steps[1]} />
        </ol>
        {copyButton}
        {copyFailed}
      </GateCard>
    );
  }

  const chrome = isAndroidChrome(userAgent);
  return (
    <GateCard heading={INSTALL.gate.heading} body={INSTALL.gate.body} fine={INSTALL.gate.alreadyInstalled}>
      {canPrompt ? (
        <button type="button" className={`ei-button-dawn ${island.primary}`} onClick={() => void install()}>
          <span>{INSTALL.gate.install}</span>
        </button>
      ) : (
        <div className={wall.menu}>
          <p className={wall.lead}>{INSTALL.gate.menuLead}</p>
          <MenuPicture />
          <ol className={styles.steps}>
            <Step icon={<EllipsisVertical className={styles.stepIcon} />} text={INSTALL.android.steps[0]} />
            <Step icon={<SquarePlus className={styles.stepIcon} />} text={INSTALL.android.steps[1]} />
          </ol>
          {chrome ? (
            <p className={island.hint}>{INSTALL.gate.customTab}</p>
          ) : (
            <>
              <p className={island.hint}>{INSTALL.gate.otherBrowser}</p>
              {openInChrome}
            </>
          )}
        </div>
      )}
    </GateCard>
  );
}

function Step({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <li className={styles.step}>
      <span className={styles.stepArt} aria-hidden="true">
        {icon}
      </span>
      <span>{text}</span>
    </li>
  );
}

/** Chrome's top bar with ⋮ lit and its menu open on "ติดตั้งแอป": the picture beside the steps. */
function MenuPicture() {
  return (
    <div className={wall.picture} aria-hidden="true">
      <div className={wall.bar}>
        <span className={wall.address} />
        <span className={wall.dots}>
          <EllipsisVertical className={styles.icon} />
        </span>
      </div>
      <div className={wall.dropdown}>
        <span className={wall.row} />
        <span className={`${wall.row} ${wall.rowLit}`}>
          <SquarePlus className={styles.icon} />
          <span>{INSTALL.gate.menuItem}</span>
        </span>
        <span className={wall.row} />
      </div>
    </div>
  );
}

function stripGate(href: string): string {
  try {
    const url = new URL(href);
    url.searchParams.delete(GATE_PARAM);
    return url.toString();
  } catch {
    return href;
  }
}
