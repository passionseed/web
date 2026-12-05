import {
  discordNudgeContent,
  NUDGE_VARIANTS,
  nudgeContext,
  nudgeVariant,
  pickDiscordNudges,
  type NudgeContext,
  type NudgeKind,
  type NudgeRow,
  type NudgeSignUp,
  type NudgeVariant,
} from "../discord-nudge";

const T1 = "0123456789abcdef0123456789abcdef";
const T2 = "fedcba9876543210fedcba9876543210";
const BASE = "https://passionseed.org";
const SEAT_URL = `${BASE}/hackathon/join/${T1}`;
const BUTTON = "เข้า Discord ด้วยบัญชีของเรา";

const row = (over: Partial<NudgeRow>): NudgeRow => ({
  id: "reg-1",
  pay_token: T1,
  status: "paid",
  user_id: null,
  discord_user_id: null,
  contact_email: "student@example.com",
  amount_baht: 149,
  member_count: 1,
  team_id: "team-1",
  buddy_pass_code: null,
  buddy_pass_from_registration_id: null,
  ...over,
});

let nextId = 0;
const JOINED = "2026-12-01T00:00:00Z";
const signUp = (over: Partial<NudgeSignUp>): NudgeSignUp => ({
  id: `reg-${++nextId}`,
  status: "paid",
  member_count: 1,
  created_at: JOINED,
  team_joined_at: null,
  team_id: null,
  buddy_pass_from_registration_id: null,
  ...over,
});
const hoursAfterJoin = (h: number) => new Date(Date.parse(JOINED) + h * 3_600_000);

const ctx = (spots: Record<string, number> = {}, claimed: string[] = []): NudgeContext => ({
  spotsLeft: new Map(Object.entries(spots)),
  claimedPasses: new Set(claimed),
});

const solo199 = row({ amount_baht: 199, team_id: null, buddy_pass_code: "0123456789ab" });

describe("pickDiscordNudges", () => {
  it("picks paid sign-ups without a linked account, one per sign-up", () => {
    const nudges = pickDiscordNudges(
      [row({}), row({}), row({ pay_token: T2, contact_email: " other@example.com " })],
      ctx({ "team-1": 3 }),
    );
    expect(nudges).toEqual([
      { to: "student@example.com", payToken: T1, variant: { name: "team-open", ask: 2 } },
      { to: "other@example.com", payToken: T2, variant: { name: "team-open", ask: 2 } },
    ]);
  });

  it("skips linked, unpaid and address-less sign-ups", () => {
    expect(
      pickDiscordNudges(
        [
          row({ user_id: "11111111-1111-4111-8111-111111111111" }),
          row({ status: "pending" }),
          row({ status: "review" }),
          row({ contact_email: null }),
          row({ contact_email: "not-an-address" }),
        ],
        ctx(),
      )
    ).toEqual([]);
  });
});

describe("nudgeContext", () => {
  it("counts seats left like the paid page: every sign-up but cancelled ones, a fresh unpaid one included", () => {
    const { spotsLeft } = nudgeContext(
      [
        signUp({ team_id: "a", member_count: 2 }),
        signUp({ team_id: "a", status: "pending", team_joined_at: "2026-12-01T00:30:00Z" }),
        signUp({ team_id: "a", status: "cancelled", member_count: 2 }),
        signUp({ team_id: "b", member_count: 5 }),
        signUp({ team_id: "c", member_count: 4 }),
        signUp({}),
      ],
      undefined,
      hoursAfterJoin(1)
    );
    expect(Object.fromEntries(spotsLeft)).toEqual({ a: 2, b: 0, c: 1 });
  });

  it("frees an unpaid seat held past its time, as the paid page does", () => {
    const team = [signUp({ team_id: "a", member_count: 2 }), signUp({ team_id: "a", status: "pending", team_joined_at: "2026-12-01T00:30:00Z" })];
    expect(nudgeContext(team, undefined, hoursAfterJoin(1)).spotsLeft.get("a")).toBe(2);
    expect(nudgeContext(team, undefined, hoursAfterJoin(8)).spotsLeft.get("a")).toBe(3);
  });

  it("marks a pass used only while the friend's sign-up isn't cancelled", () => {
    const { claimedPasses } = nudgeContext([
      signUp({ buddy_pass_from_registration_id: "holder-1", status: "pending" }),
      signUp({ buddy_pass_from_registration_id: "holder-2", status: "cancelled" }),
    ]);
    expect([...claimedPasses]).toEqual(["holder-1"]);
  });
});

describe("nudgeVariant", () => {
  it("gives a ฿199 solo payer with an unused pass the buddy line, even after joining a team", () => {
    expect(nudgeVariant(solo199, ctx())).toEqual({ name: "solo-with-pass" });
    expect(nudgeVariant({ ...solo199, team_id: "team-1" }, ctx({ "team-1": 3 }))).toEqual({ name: "solo-with-pass" });
  });

  it("drops the buddy line once a friend holds the pass, or when there is no pass", () => {
    expect(nudgeVariant(solo199, ctx({}, ["reg-1"]))).toEqual({ name: "team-full" });
    expect(nudgeVariant({ ...solo199, buddy_pass_code: null }, ctx())).toEqual({ name: "team-full" });
    // Signed up on someone else's pass: no pass of their own.
    expect(nudgeVariant(row({ amount_baht: 99, team_id: null, buddy_pass_from_registration_id: "x" }), ctx())).toEqual({
      name: "team-full",
    });
  });

  it("asks a team with open seats for 2 friends, or 1 when one seat is left", () => {
    expect(nudgeVariant(row({}), ctx({ "team-1": 3 }))).toEqual({ name: "team-open", ask: 2 });
    expect(nudgeVariant(row({}), ctx({ "team-1": 1 }))).toEqual({ name: "team-open", ask: 1 });
  });

  it("gives a full team the Discord line only", () => {
    expect(nudgeVariant(row({}), ctx({ "team-1": 0 }))).toEqual({ name: "team-full" });
  });
});

const VARIANTS: NudgeVariant[] = [{ name: "team-open", ask: 2 }, { name: "team-open", ask: 1 }, { name: "solo-with-pass" }, { name: "team-full" }];
const KINDS: NudgeKind[] = ["first", "reminder"];
const content = (kind: NudgeKind, variant: NudgeVariant, buddySubject?: "owe" | "pass") =>
  discordNudgeContent({ kind, variant, payToken: T1, base: BASE, buddySubject });

describe("discordNudgeContent", () => {
  // The exact copy in elemental-push-1-3dec/drafts-th.md, section (a).
  it("uses the drafts' first email for each line", () => {
    expect(content("first", { name: "team-open", ask: 2 })).toMatchObject({
      subject: "ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00: เข้า Discord และชวนเพื่อนเข้าทีม คนละ ฿149",
      text: `เปิดหน้าที่นั่งของคุณ แล้วกด "เข้า Discord ด้วยบัญชีของเรา" ระบบพาเข้ากลุ่มของงานให้เลย แล้วชวนเพื่อน 2 คนเข้าทีม คนละ ฿149 ปิดรับสมัคร ศ. 4 ธ.ค. 23:59 น.\n\nเปิดหน้าที่นั่งของฉัน: ${SEAT_URL}\n\nPassionSeed`,
    });
    expect(content("first", { name: "solo-with-pass" })).toMatchObject({
      subject: "เพื่อนคุณต้องเลี้ยงข้าวคุณ",
      text: `เปิดหน้าที่นั่งของคุณ แล้วกด "เข้า Discord ด้วยบัญชีของเรา" ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00\nจ่ายคนเดียวครบแล้ว เลยได้บัตรเพื่อน 1 ใบ ส่งให้เพื่อน 1 คน เพื่อนจ่ายแค่ ฿99 แทน ฿149 ใช้ได้คนเดียว ใครสมัครก่อนได้ไป\n\nเปิดหน้าที่นั่งของฉัน: ${SEAT_URL}\n\nPassionSeed`,
    });
    expect(content("first", { name: "team-full" })).toMatchObject({
      subject: "เข้า Discord ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00",
      text: `ระบบเชื่อม Discord ใช้ได้แล้ว เปิดหน้าที่นั่งของคุณ แล้วกด "เข้า Discord ด้วยบัญชีของเรา" จะได้เข้าเซิร์ฟเวอร์ก่อนเปิดงานศุกร์ 4 ธ.ค. 19:00\n\nเปิดหน้าที่นั่งของฉัน: ${SEAT_URL}\n\nPassionSeed`,
    });
  });

  it("fills {ask} with 1 when the team has one seat left", () => {
    const { text, html } = content("first", { name: "team-open", ask: 1 });
    expect(text).toContain("แล้วชวนเพื่อน 1 คนเข้าทีม คนละ ฿149");
    expect(html).toContain("แล้วชวนเพื่อน 1 คนเข้าทีม คนละ ฿149");
    expect(text).not.toContain("ชวนเพื่อน 2 คน");
  });

  it("offers the pass's own label as the buddy subject", () => {
    expect(content("first", { name: "solo-with-pass" }, "pass").subject).toBe("บัตรเพื่อน ฿99 [เหลือ 1/1]");
    expect(content("first", { name: "team-open", ask: 2 }, "pass").subject).toContain("ชวนเพื่อนเข้าทีม");
  });

  it("uses the drafts' Thursday reminder, with the team invite only for open seats", () => {
    const subject = "พรุ่งนี้ 19:00 เปิดงาน: เข้า Discord หรือยัง";
    const line = `ยังไม่ได้เข้า Discord เปิดหน้าที่นั่งของคุณ แล้วกด "เข้า Discord ด้วยบัญชีของเรา" ปุ่มเดียว จะได้มีที่นั่งตอนเปิดงานพรุ่งนี้ 19:00`;
    const tail = `\n\nเปิดหน้าที่นั่งของฉัน: ${SEAT_URL}\n\nPassionSeed`;
    expect(content("reminder", { name: "team-open", ask: 1 })).toMatchObject({
      subject,
      text: `${line}\nชวนเพื่อนเข้าทีม คนละ ฿149 ได้ถึงพรุ่งนี้ 23:59 น.${tail}`,
    });
    for (const variant of [{ name: "solo-with-pass" }, { name: "team-full" }] as const) {
      expect(content("reminder", variant, "pass")).toMatchObject({ subject, text: `${line}${tail}` });
    }
  });

  it("names the real button and links the seat page in every email", () => {
    for (const kind of KINDS) {
      for (const variant of VARIANTS) {
        const { text, html } = content(kind, variant);
        expect(text).toContain(`"${BUTTON}"`);
        expect(html).toContain(`&quot;${BUTTON}&quot;`);
        expect(`${text}${html}`).not.toContain("Connect Discord");
        expect(text).toContain(`เปิดหน้าที่นั่งของฉัน: ${SEAT_URL}`);
        expect(html).toContain(`href="${SEAT_URL}"`);
      }
    }
  });

  it("has no em dashes and nothing personal: only the seat link, no address, no team", () => {
    expect(NUDGE_VARIANTS).toEqual(["team-open", "solo-with-pass", "team-full"]);
    // Real-looking rows through the script's path: one sign-up per line.
    const T3 = "00112233445566778899aabbccddeeff";
    const nudges = pickDiscordNudges(
      [
        row({ contact_email: "a.student@example.com" }),
        row({ id: "reg-2", pay_token: T2, contact_email: "b.student@example.com", team_id: "team-2" }),
        { ...solo199, id: "reg-3", pay_token: T3, contact_email: "c.student@example.com" },
      ],
      ctx({ "team-1": 1, "team-2": 0 }),
    );
    expect(nudges.map((n) => n.variant.name)).toEqual(["team-open", "team-full", "solo-with-pass"]);
    for (const kind of KINDS) {
      for (const { payToken, variant } of nudges) {
        for (const buddySubject of ["owe", "pass"] as const) {
          const { subject, text, html } = discordNudgeContent({ kind, variant, payToken, base: BASE, buddySubject });
          const all = `${subject}\n${text}\n${html}`;
          const url = `${BASE}/hackathon/join/${payToken}`;
          expect(all).not.toMatch(/\u2014/);
          expect(all).not.toContain("@");
          expect(all).not.toMatch(/team-[12]|reg-[123]|student|example\.com/);
          expect(text.match(/https?:\/\/\S+/g)).toEqual([url]);
          expect(html.match(/https?:\/\/[^"\s<]+/g)).toEqual([url]);
        }
      }
    }
  });
});

describe("the room kind (the event is running)", () => {
  const ACCOUNT = "11111111-1111-4111-8111-111111111111";

  it("picks paid sign-ups with no linked Discord, with or without an account", () => {
    const nudges = pickDiscordNudges(
      [
        row({ user_id: ACCOUNT }),
        row({ pay_token: T2, user_id: ACCOUNT, discord_user_id: "900000000000000001" }),
        row({ pay_token: "00112233445566778899aabbccddeeff", status: "pending" }),
      ],
      ctx({ "team-1": 0 }),
      "room",
    );
    expect(nudges.map((n) => n.payToken)).toEqual([T1]);
    // The first email still skips anyone with an account, as before.
    expect(pickDiscordNudges([row({ user_id: ACCOUNT })], ctx(), "first")).toEqual([]);
  });

  it("is one email for every line: why the room is hidden, the button, the other-account fix", () => {
    const texts = VARIANTS.map((v) => content("room", v).text);
    expect(new Set(texts).size).toBe(1);
    const { subject, text, html } = content("room", { name: "team-full" });
    expect(subject).toBe("ยังไม่เห็นห้องทีมใน Discord? เชื่อม Discord กับที่นั่งก่อน");
    expect(text).toContain(`"${BUTTON}"`);
    expect(text).toContain("discord.com");
    expect(text).toContain(`เปิดหน้าที่นั่งของฉัน: ${SEAT_URL}`);
    expect(html).toContain(`href="${SEAT_URL}"`);
    expect(`${subject}${text}`).not.toMatch(/[\u2014\u2013]/);
  });
});
