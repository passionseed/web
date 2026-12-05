import { b2 } from "@/lib/backblaze";

import { parseJudgeRecord, type JudgeRecord } from "./owner-judge";

/** Judging slots in the bucket, no database: elemental-owners/<org>/_judge.json (owner-judge.ts). */
export const judgeKey = (org: string) => `elemental-owners/${org}/_judge.json`;

async function readJson(key: string): Promise<unknown> {
  const res = await fetch(b2.publicUrl(key), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Bucket read failed: ${res.status}`);
  return res.json().catch(() => null);
}

export async function loadJudge(org: string): Promise<JudgeRecord | null> {
  return parseJudgeRecord(await readJson(judgeKey(org)));
}

export async function saveJudge(record: JudgeRecord): Promise<void> {
  await b2.putText(judgeKey(record.org), JSON.stringify(record, null, 2));
}

/** Every judging slot, in time order. */
export async function loadJudgeSlots(): Promise<JudgeRecord[]> {
  const keys = (await b2.listObjects("elemental-owners/")).map((o) => o.key).filter((k) => /^elemental-owners\/[a-z0-9][a-z0-9-]{1,47}\/_judge\.json$/.test(k));
  const rows = await Promise.all(keys.map((k) => readJson(k).then(parseJudgeRecord).catch(() => null)));
  return rows.filter((r): r is JudgeRecord => r !== null).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
