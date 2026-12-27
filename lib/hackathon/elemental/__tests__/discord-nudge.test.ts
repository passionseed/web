import { readFileSync } from "fs";
import { join } from "path";

import {
  discordInviteContent,
  discordNudgeContent,
  EMAIL_SIGN_IN_TH,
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
const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const BASE = "https://passionseed.org";
const SEAT_URL = `${BASE}/hackathon/join/${T1}`;
const BUTTON = "เข้า Discord ด้วยบัญชีของเรา";

const row = (over: Partial<NudgeRow>): NudgeRow => ({
  id: "reg-1",
  pay_token: T1,
  status: "paid",
  user_id: null,
  discord_user_id: null,
  discord_error: null,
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
      { to: "student@example.com", payToken: T1, variant: { name: "team-open", ask: 2 }, hasAccount: false },
      { to: "other@example.com", payToken: T2, variant: { name: "team-open", ask: 2 }, hasAccount: false },
    ]);
  });

  it("picks paid sign-ups with an account but no Discord, and says they have an account", () => {
    const nudges = pickDiscordNudges([row({ user_id: ACCOUNT })], ctx(), "live");
    expect(nudges.map((n) => n.hasAccount)).toEqual([true]);
  });

  it("skips Discord-connected, unpaid and address-less sign-ups", () => {
    expect(
      pickDiscordNudges(
        [
          row({ discord_user_id: "123456789012345678" }),
          row({ user_id: ACCOUNT, discord_user_id: "123456789012345678", discord_error: "not_in_server" }),
          row({ status: "pending" }),
          row({ status: "review" }),
          row({ contact_email: null }),
          row({ contact_email: "not-an-address" }),
        ],
        ctx(),
      )
    ).toEqual([]);
  });

  it("invite picks only those connected but not added to the server", () => {
    const rows = [
      row({}),
      row({ pay_token: T2, user_id: ACCOUNT, discord_user_id: "123456789012345678", discord_error: "not_in_server" }),
      row({ pay_token: T2, user_id: ACCOUNT, discord_user_id: "123456789012345678" }),
      row({ pay_token: T2, user_id: ACCOUNT, discord_user_id: "123456789012345678", discord_error: "island_conflict" }),
    ];
    expect(pickDiscordNudges(rows, ctx(), "invite").map((n) => n.payToken)).toEqual([T2]);
    expect(pickDiscordNudges(rows, ctx(), "live").map((n) => n.payToken)).toEqual([T1]);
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
const KINDS: Exclude<NudgeKind, "invite">[] = ["first", "reminder", "live"];
const content = (kind: Exclude<NudgeKind, "invite">, variant: NudgeVariant, buddySubject?: "owe" | "pass") =>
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

  it("live, no account: the event is on, press the Discord button on the seat page", () => {
    expect(discordNudgeContent({ kind: "live", variant: { name: "team-full" }, payToken: T1, base: BASE })).toMatchObject({
      subject: "งานเริ่มแล้ว: เข้า Discord ของงานได้เลย",
      text: `งานเริ่มแล้วตั้งแต่ศุกร์ 4 ธ.ค. 19:00 ทีมต่างๆ ทำงานกันอยู่บน Discord\nเปิดหน้าที่นั่งของคุณ แล้วกด "เข้า Discord ด้วยบัญชีของเรา" ระบบพาเข้า Discord ของงานให้เลย\n\nเปิดหน้าที่นั่งของฉัน: ${SEAT_URL}\n\nPassionSeed`,
    });
  });

  it("live, with an account: sign in with the email code first, then the same button", () => {
    const { subject, text } = discordNudgeContent({ kind: "live", variant: { name: "team-open", ask: 2 }, payToken: T1, base: BASE, hasAccount: true });
    expect(subject).toBe("งานเริ่มแล้ว: เข้า Discord ของงานได้เลย");
    expect(text).toBe(
      `งานเริ่มแล้วตั้งแต่ศุกร์ 4 ธ.ค. 19:00 ทีมต่างๆ ทำงานกันอยู่บน Discord\nเปิดหน้าที่นั่งของคุณ ถ้าหน้าขอให้เข้าสู่ระบบ กด "ไม่มี Discord? ใช้อีเมลที่ใช้สมัคร" แล้วใส่รหัส 6 หลักที่ส่งไปทางอีเมล จากนั้นกด "เข้า Discord ด้วยบัญชีของเรา"\n\nเปิดหน้าที่นั่งของฉัน: ${SEAT_URL}\n\nPassionSeed`,
    );
    // Nothing from before the opening, no team line.
    expect(text).not.toMatch(/ก่อนเปิดงาน|พรุ่งนี้|ชวนเพื่อน/);
  });

  it("quotes the signed-out home's real email sign-in label", () => {
    const signIn = readFileSync(join(__dirname, "../../../../components/hackathon/elemental/home/HomeSignIn.tsx"), "utf8");
    expect(signIn).toContain(EMAIL_SIGN_IN_TH);
  });

  it("invite: the server's invite link and nothing else", () => {
    const invite = "https://discord.gg/example";
    const { subject, text, html } = discordInviteContent(invite);
    expect(subject).toBe("ลิงก์เชิญเข้า Discord ของงาน");
    expect(text).toBe(
      `เชื่อมบัญชี Discord แล้ว แต่ระบบพาเข้า Discord ของงานให้ไม่ได้ งานเริ่มแล้วตั้งแต่ศุกร์ 4 ธ.ค. 19:00 เข้าด้วยลิงก์เชิญนี้ได้เลย\n\nเข้า Discord ของงาน: ${invite}\n\nPassionSeed`,
    );
    expect(html).toContain(`href="${invite}"`);
    expect(`${subject}${text}${html}`).not.toMatch(/\u2014/);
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
