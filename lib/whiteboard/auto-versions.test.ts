import { AUTO_VERSION_GAP_MS, autoVersionStep, keepsVersions } from "./auto-versions";
import { readVersions } from "./shift-cards";

const NOW = Date.UTC(2026, 11, 6, 10, 0, 0);
const at = (msAgo: number) => new Date(NOW - msAgo).toISOString();
const TEMPLATE = "กลุ่มคน: …\nต้องทำอะไร: …";
const v = (n: number, text: string, by: string, msAgo: number) => ({ v: n, text, at: at(msAgo), by });

describe("autoVersionStep", () => {
  it("saves the first version once someone writes on a card that keeps versions", () => {
    const step = autoVersionStep({ kind: "problem", customData: { card: "problem", template: TEMPLATE }, text: "กลุ่มคน: แม่ค้า\nต้องทำอะไร: …", meId: "u1", now: NOW });
    expect(step).not.toBe("wait");
    expect(step).not.toBe("done");
    const versions = readVersions((step as { save: Record<string, unknown> }).save);
    expect(versions).toEqual([{ v: 1, text: "กลุ่มคน: แม่ค้า\nต้องทำอะไร: …", at: at(0), by: "u1" }]);
  });

  it("keeps nothing for an untouched template, a kind without versions, or the text already saved", () => {
    expect(autoVersionStep({ kind: "problem", customData: { template: TEMPLATE }, text: `${TEMPLATE}\n`, meId: "u1", now: NOW })).toBe("done");
    expect(autoVersionStep({ kind: "interview", customData: {}, text: "คุยแล้ว", meId: "u1", now: NOW })).toBe("done");
    expect(autoVersionStep({ kind: "idea", customData: { versions: [v(1, "แอปจองคิว", "u2", 1000)] }, text: " แอปจองคิว ", meId: "u1", now: NOW })).toBe("done");
  });

  it("waits on a person's own edits soon after their last version, so a typo fix is not a version", () => {
    const customData = { versions: [v(1, "แอปจองคิว", "u1", 60_000)] };
    expect(autoVersionStep({ kind: "idea", customData, text: "แอปจองคิวร้านข้าว", meId: "u1", now: NOW })).toBe("wait");
  });

  it("saves the next version after the gap, or at once when the last one was someone else's", () => {
    const old = { versions: [v(1, "แอปจองคิว", "u1", AUTO_VERSION_GAP_MS + 1000)] };
    const later = autoVersionStep({ kind: "idea", customData: old, text: "แอปจองคิวร้านข้าว", meId: "u1", now: NOW }) as { save: Record<string, unknown> };
    expect(readVersions(later.save).map((x) => x.v)).toEqual([1, 2]);
    const theirs = { versions: [v(1, "แอปจองคิว", "u2", 60_000)] };
    const mine = autoVersionStep({ kind: "idea", customData: theirs, text: "แอปจองคิวร้านข้าว", meId: "u1", now: NOW }) as { save: Record<string, unknown> };
    expect(readVersions(mine.save).at(-1)).toMatchObject({ v: 2, by: "u1" });
  });

  it("is on only for frames that say so", () => {
    expect(keepsVersions({ type: "frame", customData: { autoVersions: true } })).toBe(true);
    expect(keepsVersions({ type: "frame", customData: { project: "p" } })).toBe(false);
    expect(keepsVersions(undefined)).toBe(false);
  });
});
