import type { Answers, FeedbackRecord, SaveFeedbackInput } from "@/lib/hackathon/elemental/feedback";

export type SaveResult = { ok: true; feedback: FeedbackRecord | null } | { ok: false; error: string };

/** How the form talks to the server; the demo swaps in one that never leaves the browser. */
export type FeedbackApi = { save(input: SaveFeedbackInput): Promise<SaveResult> };

// DRAFT copy
const ERRORS: Record<string, string> = {
  signed_out: "หลุดออกจากระบบ รีเฟรชหน้าแล้วเข้าใหม่ คำตอบที่ตอบไว้ยังอยู่ในเครื่องนี้",
  no_seat: "ไม่พบการสมัครของบัญชีนี้ ลองเข้าด้วยบัญชีที่ใช้สมัคร",
  invalid: "มีบางข้อที่ยังไม่ครบหรือไม่ถูกต้อง ตรวจอีกครั้ง",
  not_submitted: "ส่งแบบสอบถามก่อน แล้วค่อยแก้ชื่อ",
  network: "ยังบันทึกไม่ได้ เน็ตอาจหลุด ลองอีกครั้ง คำตอบยังอยู่ในเครื่องนี้",
};

export function errorText(code: string): string {
  return ERRORS[code] ?? ERRORS.network;
}

export const liveApi: FeedbackApi = {
  async save(input) {
    try {
      const res = await fetch("/api/hackathon/elemental/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; feedback?: FeedbackRecord; error?: string } | null;
      if (!res.ok || !json?.ok) return { ok: false, error: json?.error ?? "network" };
      return { ok: true, feedback: json.feedback ?? null };
    } catch {
      return { ok: false, error: "network" };
    }
  },
};

/** The demo: saves into memory after a short wait, like a real round trip. */
export function demoApi(): FeedbackApi {
  let record: FeedbackRecord | null = null;
  return {
    async save(input) {
      await new Promise((r) => setTimeout(r, input.action === "draft" ? 250 : 700));
      const now = new Date().toISOString();
      const prev: FeedbackRecord = record ?? { answers: {}, step: 0, certificateName: null, submittedAt: null, updatedAt: null };
      if (input.action === "draft") record = { ...prev, answers: input.answers as Answers, step: input.step, updatedAt: now };
      else if (input.action === "submit") record = { ...prev, answers: input.answers as Answers, step: 4, certificateName: input.certificateName.trim(), submittedAt: now, updatedAt: now };
      else if (input.action === "rename_en") record = { ...prev, certificateNameEn: input.certificateNameEn.trim(), updatedAt: now };
      else record = { ...prev, certificateName: input.certificateName.trim(), updatedAt: now };
      return { ok: true, feedback: record };
    },
  };
}

type LocalDraft = { answers: Answers; step: number; name: string; savedAt: string };

const KEY = (draftKey: string) => `elemental-feedback:v1:${draftKey}`;

/** The browser's own copy of the answers, written on every change. Any storage error reads as nothing saved. */
export function readLocalDraft(draftKey: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(KEY(draftKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalDraft;
    return parsed && typeof parsed === "object" && parsed.answers ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(draftKey: string, draft: Omit<LocalDraft, "savedAt">): void {
  try {
    window.localStorage.setItem(KEY(draftKey), JSON.stringify({ ...draft, savedAt: new Date().toISOString() }));
  } catch {
    // Private mode or full storage: the server draft still saves on each step.
  }
}

export function clearLocalDraft(draftKey: string): void {
  try {
    window.localStorage.removeItem(KEY(draftKey));
  } catch {
    // Nothing to clear.
  }
}
