"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2, Share2 } from "lucide-react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatTeamCode } from "@/lib/hackathon/elemental/team-change";
import { lineShareUrl, teamInviteMessage, teamInviteUrl } from "@/lib/hackathon/elemental/team-invite";
import { isRudeTeamName, teamLabel } from "@/lib/hackathon/elemental/team-name";
import type { PublicTeam, StarterTeamMember } from "@/lib/supabase/hackathon-event-registrations";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { TEAM_NAME_RUDE } from "./join/draft";
import { ReportTeammate } from "./ReportTeammate";
import { changeTeam } from "./TeamJoin";
import styles from "./team-invite.module.css";
import { trackElemental } from "./track";
import { TextInput } from "./join/fields";

/**
 * The team on a person's own page: who has joined and paid, the invite link
 * to send friends (copy, the phone's share sheet, or LINE), the team code for
 * friends who already signed up, and a way out of the team.
 */
export function TeamInvite({
  team,
  renameToken,
  leave,
  remove,
  report,
  closedNote,
  linkAbove = false,
  demo,
}: {
  team: PublicTeam;
  renameToken?: string;
  /**
   * Lets this page leave the team. notes: what leaving does to the price and
   * the slip, if anything. until: when team changes close, as shown.
   */
  leave?: { token: string; notes: string[]; until: string };
  /** For the person who started the team, while team changes are open: everyone on it, so they can take someone out. */
  remove?: { token: string; members: StarterTeamMember[] };
  /** Lets this page tell staff about a teammate (Big, 2026-12-06). Stays after team changes close. */
  report?: { token: string };
  /** Shown in place of the way out once team changes have closed. */
  closedNote?: string;
  /** The paid page's invite (PaidInvite) already has the link buttons, so the card keeps only the team code. */
  linkAbove?: boolean;
  demo?: boolean;
}) {
  const [name, setName] = useState(team.name);
  const [origin, setOrigin] = useState("https://passionseed.org");
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    setCanShare(typeof navigator.share === "function");
  }, []);

  const url = teamInviteUrl(origin, team.inviteCode);
  const message = teamInviteMessage(name, url);
  const full = team.spotsLeft === 0;
  // After team changes close the team code no longer lets anyone in, so it isn't shown.
  const codeWorks = Boolean(leave) || !closedNote;

  const copy = async () => {
    trackElemental({ step: "invite_shared", detail: "copy" }, { once: false });
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyCode = async () => {
    trackElemental({ step: "invite_shared", detail: "code" }, { once: false });
    await navigator.clipboard.writeText(formatTeamCode(team.inviteCode)).catch(() => undefined);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  return (
    <section className="space-y-4 rounded-2xl border p-5 sm:p-6" style={{ borderColor: "rgba(29,33,31,0.18)" }}>
      <TeamName name={name} onRenamed={setName} renameToken={renameToken} demo={demo} count={team.roster.length} />

      {remove ? (
        <StarterRoster token={remove.token} members={remove.members} demo={demo} />
      ) : (
        <ul className="space-y-1.5 text-sm">
          {team.roster.map((m, i) => (
            <li key={i} className="flex items-center justify-between gap-3">
              <span>{m.name}</span>
              <span style={{ color: m.paid ? EL.ink : EL.inkSoft }}>{m.paid ? "จ่ายแล้ว" : "ยังไม่จ่าย"}</span>
            </li>
          ))}
        </ul>
      )}

      {full ? (
        <p className="text-sm" style={{ color: EL.inkSoft }}>ทีมครบแล้ว</p>
      ) : linkAbove && !codeWorks ? null : (
        <div className="space-y-3 border-t pt-4" style={{ borderColor: "rgba(29,33,31,0.12)" }}>
          {!linkAbove && (
            <>
              <p className="text-sm">
                ส่งลิงก์ให้เพื่อนอีก {team.spotsLeft} คน แต่ละคนสมัครและจ่ายเอง คนละ ฿{ELEMENTAL.groupPriceBaht}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copy}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
                  style={outline}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
                </button>
                {canShare ? (
                  <button
                    type="button"
                    onClick={() => {
                      trackElemental({ step: "invite_shared", detail: "share" }, { once: false });
                      navigator.share({ text: message }).catch(() => undefined);
                    }}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
                    style={outline}
                  >
                    <Share2 className="h-4 w-4" /> แชร์
                  </button>
                ) : (
                  <a
                    href={lineShareUrl(message)}
                    onClick={() => trackElemental({ step: "invite_shared", detail: "line" }, { once: false })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
                    style={outline}
                  >
                    <Share2 className="h-4 w-4" /> ส่งใน LINE
                  </a>
                )}
              </div>
            </>
          )}
          {/* A friend who has already signed up (alone, say) types this on their own page instead of signing up again. */}
          {codeWorks && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl px-4 py-3" style={{ backgroundColor: "rgba(29,33,31,0.05)" }}>
              <div className="min-w-0">
                <p className="text-xs" style={{ color: EL.inkSoft }}>
                  รหัสทีม สำหรับเพื่อนที่สมัครแล้ว
                </p>
                <p className="whitespace-nowrap text-xl tracking-wide" style={{ fontFamily: EL_FONT.mono }}>
                  {formatTeamCode(team.inviteCode)}
                </p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
                style={outline}
              >
                {codeCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {codeCopied ? "คัดลอกแล้ว" : "คัดลอกรหัส"}
              </button>
            </div>
          )}
        </div>
      )}

      {report && <ReportTeammate token={report.token} roster={team.roster} demo={demo} />}
      {leave && <LeaveTeam {...leave} demo={demo} />}
      {!leave && closedNote && (
        <p className="border-t pt-4 text-sm" style={{ borderColor: "rgba(29,33,31,0.12)", color: EL.inkSoft }}>
          {closedNote}
        </p>
      )}
    </section>
  );
}

/**
 * The roster as the person who started the team sees it: everyone else has a
 * quiet "เอาออก", and a pop-up asks before anything changes. The person taken
 * out comes alone after that (Angpao, 2026-12-01). DRAFT copy.
 */
function StarterRoster({ token, members, demo }: { token: string; members: StarterTeamMember[]; demo?: boolean }) {
  const router = useRouter();
  const [shown, setShown] = useState(members);
  const [asking, setAsking] = useState<StarterTeamMember | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setShown(members), [members]);

  const confirm = async () => {
    if (!asking) return;
    setBusy(true);
    setError(null);
    const failed = await changeTeam(token, { action: "remove", memberId: asking.id }, demo);
    setBusy(false);
    if (failed) return setError(failed);
    setShown((list) => list.filter((m) => m.id !== asking.id));
    setAsking(null);
    if (!demo) router.refresh();
  };

  return (
    <>
      <ul className="space-y-1.5 text-sm">
        {shown.map((m) => (
          <li key={m.id} className="flex min-h-9 items-center justify-between gap-3">
            <span>
              {m.name}
              {m.you && <span style={{ color: EL.inkSoft }}> (คุณ)</span>}
            </span>
            <span className="flex items-center gap-4">
              <span style={{ color: m.paid ? EL.ink : EL.inkSoft }}>{m.paid ? "จ่ายแล้ว" : "ยังไม่จ่าย"}</span>
              {!m.you && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setAsking(m);
                  }}
                  className={`${styles.removeLink} inline-flex min-h-11 items-center underline underline-offset-4`}
                  aria-label={`เอา ${m.name} ออกจากทีม`}
                >
                  เอาออก
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <AlertDialog
        open={asking !== null}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setAsking(null);
            setError(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-md rounded-2xl border-0" style={{ backgroundColor: EL.cream, color: EL.ink }}>
          <AlertDialogHeader>
            <AlertDialogTitle style={{ fontFamily: EL_FONT.display, fontWeight: 300 }} className="text-2xl">
              เอา {asking?.name} ออกจากทีมใช่ไหม
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm" style={{ color: EL.inkSoft }}>
                <p>{asking?.name} จะกลายเป็นมาคนเดียว ยังมีที่นั่งในงานเหมือนเดิม</p>
                <p>
                  {asking?.paid
                    ? "ค่าสมัครที่จ่ายแล้วไม่เปลี่ยน"
                    : `ยังไม่ได้จ่าย ค่าสมัครของเขาจะเป็น ฿${ELEMENTAL.priceBaht} ราคามาคนเดียว`}
                </p>
                <p>ถ้าเอาออกผิดคน เขากลับเข้าทีมได้ด้วยรหัสทีม ถ้าทีมยังมีที่ว่าง</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm" style={{ color: EL.ember }}>
              {error}
            </p>
          )}
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel disabled={busy} className="rounded-full border-0 px-5" style={{ ...outline, backgroundColor: "transparent" }}>
              ยกเลิก
            </AlertDialogCancel>
            {/* Not AlertDialogAction: that closes the pop-up before the answer comes back. */}
            <button
              type="button"
              onClick={confirm}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70"
              style={{ backgroundColor: EL.ember, color: EL.cream }}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} เอาออกจากทีม
            </button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Leave the team: a quiet link, then one question before anything changes. */
function LeaveTeam({ token, notes, until, demo }: { token: string; notes: string[]; until: string; demo?: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const leave = async () => {
    setBusy(true);
    setError(null);
    const failed = await changeTeam(token, { action: "leave" }, demo);
    setBusy(false);
    if (failed) return setError(failed);
    setAsking(false);
    if (demo) return setDone(true);
    router.refresh();
  };

  if (done) {
    return (
      <p role="status" className="border-t pt-4 text-sm" style={{ borderColor: "rgba(29,33,31,0.12)" }}>
        ออกจากทีมแล้ว (เดโม ไม่ได้บันทึก)
      </p>
    );
  }

  if (!asking) {
    return (
      <div className="flex flex-wrap items-baseline gap-x-2 border-t pt-4 text-sm" style={{ borderColor: "rgba(29,33,31,0.12)", color: EL.inkSoft }}>
        <button type="button" onClick={() => setAsking(true)} className="underline underline-offset-4">
          ออกจากทีม
        </button>
        <span className="whitespace-nowrap">ได้ถึง {until}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t pt-4" style={{ borderColor: "rgba(29,33,31,0.12)" }}>
      <p className="text-sm">ออกจากทีมนี้ใช่ไหม กลับเข้าได้ด้วยรหัสทีม ถ้าทีมยังมีที่ว่าง</p>
      {notes.map((note) => (
        <p key={note} className="text-sm" style={{ color: EL.inkSoft }}>
          {note}
        </p>
      ))}
      {error && (
        <p role="alert" className="text-sm" style={{ color: EL.ember }}>
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={leave}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70"
          style={{ backgroundColor: EL.ink, color: EL.cream }}
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} ออกจากทีม
        </button>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setAsking(false);
          }}
          className="rounded-full px-5 py-2.5 text-sm font-semibold"
          style={outline}
        >
          ยกเลิก
        </button>
      </div>
    </div>
  );
}

const outline = { boxShadow: `inset 0 0 0 1px ${EL.ink}` };

/** The team's name, and for the person who started it, a way to change it. */
function TeamName({
  name,
  onRenamed,
  renameToken,
  demo,
  count,
}: {
  name: string;
  onRenamed: (name: string) => void;
  renameToken?: string;
  demo?: boolean;
  count: number;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    const next = draft.trim();
    if (!next) return setError("ใส่ชื่อทีมก่อน");
    if (isRudeTeamName(next)) return setError(TEAM_NAME_RUDE);
    if (next === name) return setEditing(false);
    setSaving(true);
    setError(null);
    const ok = demo
      ? true
      : await fetch(`/api/hackathon/elemental/${renameToken}/team-name`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: next }),
        })
          .then((r) => r.ok)
          .catch(() => false);
    setSaving(false);
    if (!ok) return setError("เปลี่ยนชื่อไม่สำเร็จ ลองอีกครั้ง");
    onRenamed(next);
    setEditing(false);
    if (!demo) router.refresh();
  };

  if (editing) {
    return (
      <form onSubmit={save} className="space-y-2">
        <TextInput
          autoFocus
          aria-label="ชื่อทีม"
          value={draft}
          maxLength={80}
          invalid={!!error}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          className="!mt-0"
        />
        {/* The name also goes up in the lobby and on the board, for everyone to see (one team name, 2026-12-02). */}
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          ห้ามใช้ชื่อจริงหรือชื่อเล่น ชื่อนี้ขึ้นในห้องรอให้ทุกคนเห็น
        </p>
        {error && (
          <p role="alert" className="text-sm" style={{ color: EL.ember }}>
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-70"
            style={{ backgroundColor: EL.ink, color: EL.cream }}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} บันทึก
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(name);
              setError(null);
              setEditing(false);
            }}
            className="rounded-full px-5 py-2.5 text-sm font-semibold"
            style={outline}
          >
            ยกเลิก
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="min-w-0 break-words text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {teamLabel(name)}
      </p>
      <div className="flex shrink-0 items-baseline gap-3">
        {renameToken && (
          <button
            type="button"
            onClick={() => {
              setDraft(name);
              setEditing(true);
            }}
            className="text-sm underline underline-offset-4"
            style={{ color: EL.inkSoft }}
          >
            เปลี่ยนชื่อ
          </button>
        )}
        <p className="text-xs" style={{ fontFamily: EL_FONT.mono, color: EL.inkSoft }}>
          {count}/{ELEMENTAL.maxGroupSize}
        </p>
      </div>
    </div>
  );
}
