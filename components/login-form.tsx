"use client";

import { useEffect, useState, useSyncExternalStore, type MouseEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { SiDiscord, SiGoogle } from "@icons-pack/react-simple-icons";

import { EmailSignIn } from "@/components/auth/EmailSignIn";
import { InAppNotice } from "@/components/auth/InAppNotice";
import type { InAppBrowser, Phone } from "@/lib/auth/inAppBrowser";
import { LOGIN_COPY, LOGIN_REASON_COPY } from "@/lib/auth/loginCopy";
import { CHOOSE_ACCOUNT, type Provider } from "@/lib/auth/providers";
import { rememberLoginNext } from "@/lib/auth/loginNextCookie";
import type { LoginReason } from "@/lib/auth/loginReason";
import { safeRedirectPath } from "@/lib/security/redirects";
import { createClient } from "@/utils/supabase/client";
import styles from "@/components/auth/login.module.css";

/** The provider this browser signed in with last, so a returning student picks the same account. */
const LAST_PROVIDER_KEY = "ps:lastProvider";
const readLastProvider = (): Provider | null => {
  try {
    const value = window.localStorage.getItem(LAST_PROVIDER_KEY);
    return value === "google" || value === "discord" ? value : null;
  } catch {
    return null;
  }
};
const noSubscribe = () => () => {};

/** Where the person is headed, shown so a redirect to login does not feel like a dead end. */
export type LoginContext = {
  /** Lines of the heading. */
  title: string[];
  board?: { title: string; ownerName: string; memberCount: number; thumbnail: string | null };
};

export function LoginForm({ next = "/", context, primary = "google", reason = null, inApp = null, phone = "android", triedBrowser = false, choose = false }: {
  next?: string;
  context?: LoginContext;
  /** The filled button when this browser has no last provider (Discord for hackathon links). */
  primary?: Provider;
  /** Why the last try did not finish. */
  reason?: LoginReason | null;
  /** The app whose built-in browser this is; Google cannot sign in there. */
  inApp?: InAppBrowser | null;
  phone?: Phone;
  /** LINE was already asked to open the page in the phone's browser. */
  triedBrowser?: boolean;
  /** Came here to change account, so make the provider ask which one. */
  choose?: boolean;
}) {
  const [pending, setPending] = useState<Provider | "email" | null>(null);
  const lastProvider = useSyncExternalStore(noSubscribe, readLastProvider, () => null);
  // One white button per screen: in an in-app browser it is the way out.
  const filled = inApp ? null : (lastProvider ?? primary);
  const providers = inApp ? PROVIDERS.filter(({ id }) => id !== "google") : PROVIDERS;
  const [error, setError] = useState<string>(reason ? LOGIN_REASON_COPY[reason] : "");
  const supabase = createClient();
  const safeNext = safeRedirectPath(next, "/");

  // Coming back with the phone's Back button restores this page as it was left.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => event.persisted && setPending(null);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  function getRedirectTo() {
    // Keep development cookies and the existing OAuth allowlist compatible.
    const origin = window.location.origin
      .replace("://0.0.0.0", "://localhost")
      .replace("://[::]", "://localhost");
    const callbackUrl = new URL("/auth/callback", origin);
    callbackUrl.searchParams.set("next", safeNext);
    return callbackUrl.toString();
  }

  async function signIn(event: MouseEvent, provider: Provider) {
    // Before this code is running, the form itself starts the sign-in.
    event.preventDefault();
    if (pending) return;
    setPending(provider);
    setError("");
    try {
      window.localStorage.setItem(LAST_PROVIDER_KEY, provider);
    } catch {
      // Private mode: the hint is a nicety, sign-in still works.
    }
    rememberLoginNext(safeNext);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: getRedirectTo(), ...(choose ? { queryParams: CHOOSE_ACCOUNT[provider] } : {}) },
      });
      if (authError) throw authError;
    } catch {
      setError(LOGIN_COPY.failed);
      setPending(null);
    }
  }

  return (
    <section className={styles.copy} aria-labelledby="login-title">
      {context?.board && <BoardInvite board={context.board} />}
      <h1 id="login-title" className={styles.title}>
        {(context?.title ?? TITLE).map((line, i) => (
          <span key={line}>
            {i > 0 && <br />}
            {line}
          </span>
        ))}
      </h1>
      <p className={styles.description}>เพิ่งมาครั้งแรก? ใช้ปุ่มด้านล่างได้เลย</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {inApp && <InAppNotice app={inApp} phone={phone} next={safeNext} tried={triedBrowser} />}

      <form method="post" action="/auth/start" className={styles.providers} aria-busy={pending !== null} data-sign-in>
        <input type="hidden" name="next" value={safeNext} />
        {choose && <input type="hidden" name="choose" value="1" />}
        {providers.map(({ id, name, Icon }) => (
          <button
            key={id}
            type="submit"
            name="provider"
            value={id}
            data-going={pending === id || undefined}
            className={id === filled ? `site-button ${styles.provider}` : `site-button-ghost ${styles.provider}`}
            onClick={(event) => void signIn(event, id)}
            disabled={pending !== null}
          >
            <Loader2 className={`animate-spin ${styles.wait}`} aria-hidden="true" />
            <Icon className={styles.mark} aria-hidden="true" />
            <span>{pending === id ? `กำลังไปที่ ${name}…` : `เข้าสู่ระบบด้วย ${name}`}</span>
            {lastProvider === id && pending === null && <span className={styles.last}>ใช้ครั้งก่อน</span>}
          </button>
        ))}
      </form>
      <EmailSignIn
        next={safeNext}
        busy={pending !== null && pending !== "email"}
        onPendingChange={(on) => {
          setPending(on ? "email" : null);
          if (on) setError("");
        }}
      />
      <div className={styles.terms}>
        <p>เมื่อเข้าสู่ระบบ ถือว่าคุณยอมรับ</p>
        <p>
          <Link href="/terms">ข้อกำหนดการใช้งาน</Link> และ <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link>
        </p>
      </div>
    </section>
  );
}

const TITLE = ["เข้าสู่ระบบ", "แล้วไปสร้างต่อ"];

/** Fixed order, so the buttons never swap places between visits; only the fill moves. */
const PROVIDERS = [
  { id: "google", name: "Google", Icon: SiGoogle },
  { id: "discord", name: "Discord", Icon: SiDiscord },
] as const satisfies readonly { id: Provider; name: string; Icon: typeof SiGoogle }[];

function BoardInvite({ board }: { board: NonNullable<LoginContext["board"]> }) {
  return (
    <div className={styles.board}>
      <div className={styles.boardPreview}>
        {board.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={board.thumbnail} alt="" />
        ) : (
          <span className={styles.boardStickies} aria-hidden="true">
            <i style={{ background: "#ffe680" }} />
            <i style={{ background: "#ffb3d1" }} />
            <i style={{ background: "#a8d8ff" }} />
          </span>
        )}
      </div>
      <div className={styles.boardMeta}>
        <p className={styles.boardTitle}>{board.title}</p>
        <p className={styles.boardBy}>
          {board.ownerName} ชวนมาวาดด้วยกัน · {board.memberCount} คนในบอร์ด
        </p>
      </div>
    </div>
  );
}
