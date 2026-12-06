import type { ButtonHTMLAttributes, ReactNode } from "react";

import { RULE } from "@/components/hackathon/elemental/owner-kit/kit-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";

/**
 * Small pieces shared by the mentor sign-up, login and profile pages, in the
 * Elemental owner pages' look (OwnerFrame): cream type on the dark plate,
 * square fields, hairline rules. No server imports, so client pages use them.
 */

export { FIELD, FIELD_CLASS } from "@/components/hackathon/elemental/owner-kit/OwnerConfirm";

/** A field's label, with an optional softer hint after it. */
export function FieldLabel({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <>
      <span className="text-[18px]" style={{ fontWeight: 400 }}>
        {children}
      </span>
      {hint && (
        <>
          {" "}
          <span className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            {hint}
          </span>
        </>
      )}
    </>
  );
}

/** The one main action of a form: the cream slab, as on the owner pages. */
export function PrimaryButton({ busy = false, className = "", children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  const off = busy || rest.disabled;
  return (
    <button
      {...rest}
      disabled={off}
      aria-busy={busy}
      className={`min-h-[56px] w-full px-5 py-4 ${off ? "opacity-40" : ""} ${className}`}
      style={{ background: EL.cream, color: EL.ink, fontSize: 20, fontWeight: 400 }}
    >
      {children}
    </button>
  );
}

/** A bordered line of feedback: flame for a problem, cyan for done. */
export function Notice({ tone, children }: { tone: "error" | "done"; children: ReactNode }) {
  const color = tone === "error" ? EL.flameLight : EL.toxicCyan;
  return (
    <p className="px-4 py-3 text-[17px] leading-[1.5]" style={{ border: `1px solid ${color}`, color: tone === "error" ? EL.cream : color, fontWeight: 300 }} role={tone === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

/** A ruled section of a long form, with its heading and an optional lead. */
export function Section({ title, lead, children }: { title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10 pt-7" style={{ borderTop: RULE }}>
      <h2 className="text-[26px] leading-[1.25]" style={{ fontWeight: 300 }}>
        {title}
      </h2>
      {lead && (
        <p className="mt-2 max-w-[640px] text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          {lead}
        </p>
      )}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * The mentors' invite to the Elemental Discord server, where talks happen in
 * voice rooms with the whole team. Joining through it gives the Mentor role.
 */
export const MENTOR_DISCORD_INVITE = "https://discord.gg/56GGWqCzp";

/** First thing on the mentor dashboard: join Discord and get the role, or the talks can't be joined. */
export function DiscordJoin() {
  return (
    <div className="mt-6 px-4 py-4 sm:px-5" style={{ border: `1px solid ${EL.cream}`, background: "rgba(30,28,26,0.6)" }}>
      <h2 className="text-[22px] leading-[1.3]" style={{ fontWeight: 400 }}>
        เข้า Discord ของงาน แล้วรับ role Mentor
      </h2>
      <p className="mt-1 max-w-[620px] text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ทุกนัดคุยกับทีมในห้องเสียงบน Discord กดลิงก์นี้เพื่อเข้าเซิร์ฟเวอร์และรับ role Mentor ก่อนถึงนัดแรกของคุณ
      </p>
      <a
        href={MENTOR_DISCORD_INVITE}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-[48px] items-center px-5 text-[17px]"
        style={{ background: EL.cream, color: EL.ink, fontWeight: 400 }}
      >
        เข้า Discord
      </a>
    </div>
  );
}

/** The optional links a mentor can show on their card. */
export const SOCIAL_FIELDS = [
  { name: "instagram_url", label: "Instagram", placeholder: "https://instagram.com/yourhandle" },
  { name: "linkedin_url", label: "LinkedIn", placeholder: "https://linkedin.com/in/yourprofile" },
  { name: "website_url", label: "Website / Portfolio", placeholder: "https://yourwebsite.com" },
] as const;

/** How a mentor gets the 6-character code that links LINE to their profile. */
export function LineSteps() {
  return (
    <ol className="list-decimal space-y-1 pl-6 text-[17px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
      <li>
        เพิ่ม <strong style={{ color: EL.cream, fontWeight: 400 }}>@187nbxsu</strong> เป็นเพื่อนใน LINE
      </li>
      <li>Bot จะส่งโค้ดให้คุณทางแชท</li>
      <li>กรอกโค้ดนั้นด้านล่าง</li>
    </ol>
  );
}
