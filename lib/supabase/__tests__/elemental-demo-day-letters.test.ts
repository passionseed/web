/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import sharp from "sharp";

import { createAdminClient } from "@/utils/supabase/admin";

import { fakeSupabase, type Tables } from "../test-utils/fake-supabase";
import {
  claimLetterSend,
  issueLetter,
  letterPdfById,
  letterPdfForMember,
  lettersDueForBot,
  loadLetterSettings,
  markLetterSent,
  saveLetterSettings,
  setStudentsOpen,
  studentsOpen,
  uploadLetterAsset,
} from "../elemental-demo-day-letters";

const ED = "elemental-2026";
let PNG: Buffer;
beforeAll(async () => {
  // A real signature-sized image, so the upload's decode check passes.
  PNG = await sharp({ create: { width: 400, height: 150, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
});

function world(): Tables {
  return {
    elemental_demo_day_letters: [],
    elemental_demo_day_letter_settings: [],
    elemental_demo_day_rsvps: [
      { edition: ED, registration_member_id: "mem-a", team_id: "team-1", attending: true, letter_wanted: true },
      { edition: ED, registration_member_id: "mem-b", team_id: "team-1", attending: true, letter_wanted: true },
    ],
    elemental_demo_day_invites: [{ edition: ED, team_id: "team-1", revoked_at: null }],
    elemental_members: [
      { edition: ED, registration_member_id: "mem-a", discord_user_id: "111111111111111111" },
      { edition: ED, registration_member_id: "mem-b", discord_user_id: null },
    ],
  };
}
function setup(t: Tables = world()) {
  const fake = fakeSupabase(t);
  (createAdminClient as jest.Mock).mockReturnValue(fake.client);
  return fake;
}
const a = { memberId: "mem-a", teamName: "เมนิเฟส" };
const b = { memberId: "mem-b", teamName: "เมนิเฟส" };

describe("issueLetter", () => {
  it("numbers letters from 027 and never reuses a number", async () => {
    setup();
    expect((await issueLetter(a, "รร.เอ", "ด.ญ.เอ")).number).toBe(27);
    expect((await issueLetter(b, "รร.บี", "ด.ช.บี")).number).toBe(28);
  });

  it("keeps the number and version when nothing changes, and bumps the version when the school changes", async () => {
    setup();
    await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    expect(await issueLetter(a, "รร.เอ", "ด.ญ.เอ")).toMatchObject({ number: 27, version: 1 });
    expect(await issueLetter(a, "รร.เอใหม่", "ด.ญ.เอ")).toMatchObject({ number: 27, version: 2 });
  });
});

describe("settings and the signature", () => {
  it("uses the defaults until staff save, and takes only a PNG or JPEG for the signature", async () => {
    setup();
    expect(await loadLetterSettings()).toMatchObject({ signerTitle: "กรรมการและผู้ร่วมก่อตั้ง", contact: "events@passionseed.org", hasSignature: false });
    expect(await uploadLetterAsset("signature", Buffer.from("not an image"), "admin-1")).toBe("bad_image");
    expect(await uploadLetterAsset("signature", PNG, "admin-1")).toBe("ok");
    await saveLetterSettings({ signerName: "นายผู้ลงนาม", signerTitle: "กรรมการ", orgName: "PassionSeed", contact: "events@passionseed.org" }, "admin-1");
    expect(await loadLetterSettings()).toMatchObject({ signerName: "นายผู้ลงนาม", hasSignature: true });
  });
});

describe("the bot's letters", () => {
  async function signed() {
    await uploadLetterAsset("signature", PNG, "admin-1");
    await saveLetterSettings({ signerName: "นายผู้ลงนาม", signerTitle: "กรรมการ", orgName: "PassionSeed", contact: "events@passionseed.org" }, "admin-1");
  }

  it("lists nothing before the letter is signed", async () => {
    setup();
    await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    expect(await lettersDueForBot()).toEqual([]);
  });

  it("lists signed letters for students with Discord, still coming and still wanting a letter", async () => {
    const t = world();
    setup(t);
    await signed();
    const la = await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    await issueLetter(b, "รร.บี", "ด.ช.บี");
    expect(await lettersDueForBot()).toEqual([{ letterId: la.id, version: 1, discordUserId: "111111111111111111" }]);
    (t.elemental_demo_day_rsvps[0] as { attending: boolean }).attending = false;
    expect(await lettersDueForBot()).toEqual([]);
  });

  it("lets one sender claim a version once, and lists it again only when the letter changes", async () => {
    setup();
    await signed();
    const la = await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    expect(await claimLetterSend(la.id, 1)).toBe(true);
    expect(await claimLetterSend(la.id, 1)).toBe(false);
    await markLetterSent(la.id, 1, "sent");
    expect(await lettersDueForBot()).toEqual([]);
    await issueLetter(a, "รร.เอใหม่", "ด.ญ.เอ");
    expect(await lettersDueForBot()).toEqual([{ letterId: la.id, version: 2, discordUserId: "111111111111111111" }]);
  });

  it("frees a failed send to try again, but never retries closed DMs", async () => {
    setup();
    await signed();
    const la = await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    await claimLetterSend(la.id, 1);
    await markLetterSent(la.id, 1, "failed");
    expect(await claimLetterSend(la.id, 1)).toBe(true);
    await markLetterSent(la.id, 1, "closed");
    expect(await lettersDueForBot()).toEqual([]);
  });

  it("draws the student's letter as a PDF", async () => {
    setup();
    await signed();
    await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    const pdf = await letterPdfForMember("mem-a");
    expect(pdf?.subarray(0, 5).toString()).toBe("%PDF-");
    expect(await letterPdfForMember("mem-x")).toBeNull();
  }, 30000);

  it("never sends a letter to a team whose invite was revoked", async () => {
    const t = world();
    setup(t);
    await signed();
    await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    (t.elemental_demo_day_invites[0] as { revoked_at: string | null }).revoked_at = "2026-12-10T01:00:00Z";
    expect(await lettersDueForBot()).toEqual([]);
  });

  it("draws only the version that was claimed", async () => {
    setup();
    await signed();
    const la = await issueLetter(a, "รร.เอ", "ด.ญ.เอ");
    await issueLetter(a, "รร.เอใหม่", "ด.ญ.เอ");
    expect(await letterPdfById(la.id, 1)).toBeNull();
    expect((await letterPdfById(la.id, 2))?.subarray(0, 5).toString()).toBe("%PDF-");
  }, 30000);

  it("refuses an image that only looks like a PNG", async () => {
    setup();
    const fakePng = Buffer.concat([PNG.subarray(0, 8), Buffer.from("garbage garbage garbage")]);
    expect(await uploadLetterAsset("signature", fakePng, "admin-1")).toBe("bad_image");
  });
});

describe("test letters", () => {
  it("are DMed to the tester's own Discord, while the test link is live", async () => {
    const t = world();
    t.elemental_demo_day_testers = [{ id: "test-1", edition: ED, full_name: "ทดสอบ", team_name: "ทีมทดสอบ", discord_user_id: "999999999999999999", revoked_at: null }];
    t.elemental_demo_day_rsvps.push({ edition: ED, registration_member_id: "test-1", team_id: null, attending: true, letter_wanted: true });
    setup(t);
    await uploadLetterAsset("signature", PNG, "admin-1");
    await saveLetterSettings({ signerName: "นายผู้ลงนาม", signerTitle: "กรรมการ", orgName: "PassionSeed", contact: "events@passionseed.org" }, "admin-1");
    const lt = await issueLetter({ memberId: "test-1", teamName: "ทีมทดสอบ" }, "รร.ทดสอบ", "ทดสอบ");
    expect(await lettersDueForBot()).toEqual([{ letterId: lt.id, version: 1, discordUserId: "999999999999999999" }]);
    (t.elemental_demo_day_testers[0] as { revoked_at: string | null }).revoked_at = "2026-12-10T00:00:00Z";
    expect(await lettersDueForBot()).toEqual([]);
  });
});

describe("the open-to-students switch (Angpao, 2026-12-09)", () => {
  it("is closed until staff open it on the admin page, and closes again", async () => {
    setup();
    expect(await studentsOpen()).toBe(false);
    await setStudentsOpen(true, "admin-1");
    expect(await studentsOpen()).toBe(true);
    await setStudentsOpen(false, "admin-1");
    expect(await studentsOpen()).toBe(false);
  });

  it("is also open when the hosting sets ELEMENTAL_DEMO_DAY_STUDENTS=open", async () => {
    setup();
    process.env.ELEMENTAL_DEMO_DAY_STUDENTS = "open";
    try {
      expect(await studentsOpen()).toBe(true);
    } finally {
      delete process.env.ELEMENTAL_DEMO_DAY_STUDENTS;
    }
  });
});
