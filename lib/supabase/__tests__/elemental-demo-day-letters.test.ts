/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";

import { fakeSupabase, type Tables } from "../test-utils/fake-supabase";
import {
  claimLetterSend,
  issueLetter,
  letterPdfForMember,
  lettersDueForBot,
  loadLetterSettings,
  markLetterSent,
  saveLetterSettings,
  uploadLetterAsset,
} from "../elemental-demo-day-letters";

const ED = "elemental-2026";
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5e2d7a70000000049454e44ae426082", "hex");

function world(): Tables {
  return {
    elemental_demo_day_letters: [],
    elemental_demo_day_letter_settings: [],
    elemental_demo_day_rsvps: [
      { edition: ED, registration_member_id: "mem-a", attending: true, letter_wanted: true },
      { edition: ED, registration_member_id: "mem-b", attending: true, letter_wanted: true },
    ],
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
    await saveLetterSettings({ signerName: "นายผู้ลงนาม", signerTitle: "กรรมการ", orgName: "PassionSeed", orgAddress: "", contact: "events@passionseed.org" }, "admin-1");
    expect(await loadLetterSettings()).toMatchObject({ signerName: "นายผู้ลงนาม", hasSignature: true });
  });
});

describe("the bot's letters", () => {
  async function signed() {
    await uploadLetterAsset("signature", PNG, "admin-1");
    await saveLetterSettings({ signerName: "นายผู้ลงนาม", signerTitle: "กรรมการ", orgName: "PassionSeed", orgAddress: "", contact: "events@passionseed.org" }, "admin-1");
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
});
