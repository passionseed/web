"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Copy, EllipsisVertical, Share, SquarePlus, X } from "lucide-react";

import { ISLAND_PATH } from "@/lib/shift/islandDoor";

import island from "../island.module.css";
import { INSTALL } from "./copy";
import styles from "./install.module.css";
import { INSTALL_MOMENT } from "./installMoment";
import { installWay, type InstallWay } from "./platform";

/** Remembered on this browser: dismissed (never again) or installed. */
export const INSTALL_NUDGE_KEY = "shift-island:install-nudge";
/** How often the nudge looks for a clear island, and how long it must stay clear. */
const TICK_MS = 400;
export const SETTLE_MS = 1200;

/** Chrome's install prompt (not in the DOM typings). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function remembered(): boolean {
  try {
    return window.localStorage.getItem(INSTALL_NUDGE_KEY) != null;
  } catch {
    return false;
  }
}

function remember(value: "dismissed" | "installed"): void {
  try {
    window.localStorage.setItem(INSTALL_NUDGE_KEY, value);
  } catch {
    // Private mode: it may ask again next visit, never twice in one.
  }
}

function currentWay(canPrompt: boolean): InstallWay {
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return installWay({ userAgent: navigator.userAgent, standalone, canPrompt, maxTouchPoints: navigator.maxTouchPoints });
}

/** A sheet or dialog is on screen (Radix and vaul unmount theirs when closed). */
function sheetOpen(): boolean {
  return document.querySelector('[role="dialog"], [role="alertdialog"]') != null;
}

/**
 * "Keep the island on your phone": a small card that offers the home-screen
 * install once, after the student's first win of the visit (the check-in went
 * in, or work went to a mentor: INSTALL_MOMENT), never on load and never over
 * a sheet. Chrome's own prompt where it has one; Share then Add to Home
 * Screen on iOS; "open in Safari or Chrome" with a copy-link button inside an
 * app's browser (Discord, Instagram...). Closing it is remembered on this
 * browser, and nothing shows on a phone that already runs the island from its
 * home screen. No service worker (lib/shift-island/app-manifest.ts).
 */
export function InstallNudge() {
  const prompt = useRef<InstallPromptEvent | null>(null);
  const [armed, setArmed] = useState(false);
  const [way, setWay] = useState<InstallWay | null>(null);
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const titleId = useId();

  // Chrome hands over its prompt once, early: keep it for the moment the student earns.
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallPromptEvent;
    };
    const onInstalled = () => {
      remember("installed");
      setWay(null);
      setArmed(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    const onMoment = () => {
      if (!remembered()) setArmed(true);
    };
    window.addEventListener(INSTALL_MOMENT, onMoment);
    return () => window.removeEventListener(INSTALL_MOMENT, onMoment);
  }, []);

  // Armed: wait until the island is clear (no sheet) for a moment, then show once.
  useEffect(() => {
    if (!armed || way) return;
    const first = currentWay(prompt.current != null);
    if (first === "installed" || first === "none") {
      setArmed(false);
      return;
    }
    let clearFor = 0;
    const timer = window.setInterval(() => {
      clearFor = sheetOpen() ? 0 : clearFor + TICK_MS;
      if (clearFor < SETTLE_MS) return;
      window.clearInterval(timer);
      setWay(currentWay(prompt.current != null));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [armed, way]);

  if (!way || way === "installed" || way === "none") return null;

  function close() {
    remember("dismissed");
    setWay(null);
    setArmed(false);
  }

  async function install() {
    const event = prompt.current;
    if (!event) return close();
    prompt.current = null;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      remember(choice.outcome === "accepted" ? "installed" : "dismissed");
    } catch {
      remember("dismissed");
    }
    setWay(null);
    setArmed(false);
  }

  async function copyLink() {
    const url = `${window.location.origin}${ISLAND_PATH}?at=door`;
    try {
      await navigator.clipboard.writeText(url);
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

  return (
    <section className={styles.nudge} aria-labelledby={titleId} data-way={way}>
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {INSTALL.title}
        </h2>
        <button type="button" className={styles.close} onClick={close} aria-label={INSTALL.close}>
          <X className={styles.icon} aria-hidden="true" />
        </button>
      </div>

      {way === "in_app" ? (
        <>
          <p className={styles.body}>{INSTALL.inApp.body}</p>
          {copyButton}
        </>
      ) : (
        <p className={styles.body}>{INSTALL.body}</p>
      )}

      {way === "prompt" ? (
        <button type="button" className={`ei-button-dawn ${island.primary}`} onClick={() => void install()}>
          <span>{INSTALL.install}</span>
        </button>
      ) : null}

      {way === "ios" ? (
        <>
          <ol className={styles.steps}>
            <li className={styles.step}>
              <span className={styles.stepArt} aria-hidden="true">
                <Share className={styles.stepIcon} />
              </span>
              <span>{INSTALL.ios.steps[0]}</span>
            </li>
            <li className={styles.step}>
              <span className={styles.stepArt} aria-hidden="true">
                <SquarePlus className={styles.stepIcon} />
              </span>
              <span>{INSTALL.ios.steps[1]}</span>
            </li>
          </ol>
          <p className={island.hint}>{INSTALL.ios.fromApp}</p>
          {copyButton}
        </>
      ) : null}

      {way === "android" ? (
        <ol className={styles.steps}>
          <li className={styles.step}>
            <span className={styles.stepArt} aria-hidden="true">
              <EllipsisVertical className={styles.stepIcon} />
            </span>
            <span>{INSTALL.android.steps[0]}</span>
          </li>
          <li className={styles.step}>
            <span className={styles.stepArt} aria-hidden="true">
              <SquarePlus className={styles.stepIcon} />
            </span>
            <span>{INSTALL.android.steps[1]}</span>
          </li>
        </ol>
      ) : null}

      {copied === "failed" ? (
        <p className={island.hint} role="status">
          {INSTALL.copyFailed}
        </p>
      ) : null}

      <button type="button" className={island.linkButton} onClick={close}>
        {INSTALL.later}
      </button>
    </section>
  );
}
