"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { SiDiscord, SiGoogle } from "@icons-pack/react-simple-icons";

import { Wordmark } from "@/components/brand/Wordmark";
import { createClient } from "@/utils/supabase/client";
import space from "@/components/shift/next/shiftNext.module.css";
import styles from "@/components/auth/login.module.css";

type Provider = "discord" | "google";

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
  description: string;
  board?: { title: string; ownerName: string; memberCount: number; thumbnail: string | null };
};

export function LoginForm({ next = "/", context, primary = "google" }: {
  next?: string;
  context?: LoginContext;
  /** The filled button when this browser has no last provider (Discord for hackathon links). */
  primary?: Provider;
}) {
  const [pending, setPending] = useState<Provider | null>(null);
  const lastProvider = useSyncExternalStore(noSubscribe, readLastProvider, () => null);
  const filled = lastProvider ?? primary;
  const [error, setError] = useState("");
  const supabase = createClient();
  const safeNext = next.startsWith("/") ? next : "/";

  function getRedirectTo() {
    // Keep development cookies and the existing OAuth allowlist compatible.
    const origin = window.location.origin
      .replace("://0.0.0.0", "://localhost")
      .replace("://[::]", "://localhost");
    const callbackUrl = new URL("/auth/callback", origin);
    callbackUrl.searchParams.set("next", safeNext);
    return callbackUrl.toString();
  }

  async function signIn(provider: Provider) {
    if (pending) return;
    setPending(provider);
    setError("");
    try {
      window.localStorage.setItem(LAST_PROVIDER_KEY, provider);
    } catch {
      // Private mode: the hint is a nicety, sign-in still works.
    }
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: getRedirectTo() },
      });
      if (authError) throw authError;
    } catch {
      setError("เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้งได้เลย");
      setPending(null);
    }
  }

  return (
    <section className={styles.copy} aria-labelledby="login-title">
      {context?.board ? (
        <BoardInvite board={context.board} />
      ) : (
        <p className={styles.brand}><Wordmark /></p>
      )}
      {context ? (
        <>
          <h1 id="login-title" className={styles.title}>
            {context.title.map((line, i) => (
              <span key={line}>
                {i > 0 && <br />}
                {line}
              </span>
            ))}
          </h1>
          <p className={styles.description}>{context.description}</p>
        </>
      ) : (
        <>
          <h1 id="login-title" className={styles.title}>เข้าสู่ระบบ<br />แล้วไปสร้างต่อ</h1>
          <p className={styles.description}>เลือกบัญชีที่ใช้ แล้วกลับไปที่โปรเจกต์ของเรา<br />เพิ่งมาครั้งแรก? เริ่มด้วยบัญชีเดียวกันได้เลย</p>
        </>
      )}

      <div className={styles.providers} aria-busy={pending !== null}>
        {PROVIDERS.map(({ id, name, Icon }) => (
          <button
            key={id}
            type="button"
            className={id === filled ? `${space.cta} ${styles.flat}` : space.ghost}
            onClick={() => void signIn(id)}
            disabled={pending !== null}
          >
            {pending === id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Icon aria-hidden="true" />}
            <span>{pending === id ? `กำลังไปที่ ${name}…` : `เข้าสู่ระบบด้วย ${name}`}</span>
            {lastProvider === id && pending === null && <span className={styles.last}>ใช้ครั้งก่อน</span>}
            <ArrowUpRight className={styles.arrow} aria-hidden="true" />
          </button>
        ))}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <Link href="/forgot-password" className={styles.help}>เคยสมัครด้วยอีเมล? ตั้งรหัสผ่านใหม่</Link>
      <p className={styles.terms}>
        เมื่อเข้าสู่ระบบ ถือว่าคุณยอมรับ<br />
        <Link href="/terms">ข้อกำหนดการใช้งาน</Link> และ <Link href="/privacy">นโยบายความเป็นส่วนตัว</Link>
      </p>
    </section>
  );
}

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
