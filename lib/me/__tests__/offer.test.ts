import { pairPriceBaht, SHIFT_COHORT_4 } from "@/lib/content/shift-cohort";
import type { UniversityWindow } from "@/lib/content/tcas-dates";
import { shiftOffer } from "@/lib/me/offer";
import { type MeFacts, meView, NO_FACTS } from "@/lib/me/programs";

const at = (day: string, time = "12:00") => new Date(`${day}T${time}:00+07:00`);
const view = (facts: Partial<MeFacts>, now = at("2027-01-05")) => meView({ ...NO_FACTS, ...facts }, now);

test("the block is there through 11 January in Bangkok and gone on the 12th", () => {
  expect(shiftOffer(70, at("2027-01-02"))).not.toBeNull();
  expect(shiftOffer(70, at("2027-01-10"))).not.toBeNull();
  expect(shiftOffer(70, at("2027-01-11", "23:59"))).not.toBeNull();
  expect(shiftOffer(70, at("2027-01-12", "00:00"))).toBeNull();
  expect(shiftOffer(70, at("2027-01-15"))).toBeNull();
});

test("every fact is the round's own, and both links carry where they came from", () => {
  const offer = shiftOffer(71, at("2027-01-05"))!;
  const c = SHIFT_COHORT_4;
  expect(offer.title.join("")).toContain(c.name);
  expect(offer.title.join("")).toContain(`${c.schedule.length} วัน`);
  expect(offer.when.join("")).toContain("11–14 ม.ค.");
  expect(offer.when.join("")).toContain(c.sessionTime);
  expect(offer.price).toContain(`฿${c.priceBaht}`);
  expect(offer.price).toContain(`฿${pairPriceBaht(c)}`);
  expect(offer.price).toContain(`${c.seats} ที่นั่ง`);
  expect(offer.apply.href).toBe("/shift/apply?round=4&utm_source=me-home");
  expect(offer.details.href).toBe("/shift/4?utm_source=me-home");
});

test("the ม.6 reason needs a checked university date after the round ends", () => {
  const now = at("2027-01-05");
  const closes = (end: string): Record<number, UniversityWindow[]> => ({
    70: [{ university: "ม.สมมติ", start: "2027-01-01", end, note: "", source: "https://example.com", checked: "2027-01-01" }],
  });
  expect(shiftOffer(70, now)!.reason).toContain("จบ 14 ม.ค.");
  expect(shiftOffer(70, now, closes("2027-01-15"))!.reason).not.toBeNull();
  expect(shiftOffer(70, now, closes("2027-01-14"))!.reason).toBeNull();
  expect(shiftOffer(70, now, {})!.reason).toBeNull();
  for (const year of [71, 72, "other", null] as const) expect(shiftOffer(year, now)!.reason).toBeNull();
});

test("after sign-up closes ม.6 keeps the dates, and nothing mentions SHIFT", () => {
  const after = view({ tcasYear: 70 }, at("2027-01-12"));
  expect(after.offer).toBeNull();
  expect(after.time?.windows).toHaveLength(3);
  expect(JSON.stringify(after)).not.toContain("SHIFT");
});

test("someone in a program keeps it first, and isn't sold another", () => {
  const inJanuary = view({ shift: [{ cohort: "SHIFT[4]", joinToken: "t", confirmed: true }], tcasYear: 70 });
  expect(inJanuary).toMatchObject({ lead: "card", offer: null, time: { grade: "m6" } });
  expect(view({ highEnrolled: true })).toMatchObject({ lead: "no-team", offer: null });
  // Finished: offered after a hackathon, not after SHIFT itself.
  expect(view({ elemental: true })).toMatchObject({ lead: "finished", offer: { apply: { label: "สมัคร SHIFT[4]" } } });
  expect(view({ shift: [{ cohort: "SHIFT[3]", joinToken: null, confirmed: true }] })).toMatchObject({ lead: "finished", offer: null });
});

test("everyone without a program is offered the round, and mentors are never asked a grade", () => {
  for (const tcasYear of [70, 71, 72, "other", null] as const) expect(view({ tcasYear }).offer).not.toBeNull();
  expect(view({ incomplete: true })).toMatchObject({ lead: "unknown", time: { answered: false } });
  expect(view({ incomplete: true }).offer).not.toBeNull();
  expect(view({ roles: ["instructor"] })).toMatchObject({ time: null, offer: null });
  expect(view({ hackathonMentor: true })).toMatchObject({ time: null, offer: null });
});
