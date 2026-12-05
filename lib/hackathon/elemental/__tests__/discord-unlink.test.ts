/** @jest-environment node */

import type { User } from "@supabase/supabase-js";

import { guildFetch } from "@/lib/discord/guildJoin";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

import { elementalGuild } from "../discordJoin";
import { isContactOwner, UNLINK_AUDIT_ACTION, unlinkElementalDiscord, viewerCanUnlink } from "../discord-unlink";
import { consumeUnlinkProof, issueUnlinkProof, UNLINK_PROOF_TTL_SECONDS } from "../discord-unlink-proof";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("../discordJoin", () => ({ elementalGuild: jest.fn() }));
jest.mock("@/lib/discord/guildJoin", () => ({
  ...jest.requireActual("@/lib/discord/guildJoin"),
  guildFetch: jest.fn(),
}));

const TOKEN = "0123456789abcdef0123456789abcdef";
const SIGNUP = "11111111-1111-4111-8111-111111111111";
const OWNER = "22222222-2222-4222-8222-222222222222";
const FRIEND_ACCOUNT = "33333333-3333-4333-8333-333333333333";
const MEMBER_ROW = "44444444-4444-4444-8444-444444444444";
const FRIEND_DISCORD = "100000000000000001";
const EVENT = "elemental-test";
const EARLIER = "2026-12-04T10:00:00.000Z";

type Row = Record<string, unknown>;

/**
 * A stand-in for the admin client over in-memory tables. It applies eq/is
 * filters to selects and updates, so a compare-and-set that no longer
 * matches changes nothing, as in PostgREST.
 */
function fakeDb(tables: Record<string, Row[]>) {
  const hooks: { beforeUpdate?: (table: string) => void } = {};
  const from = (table: string) => {
    let op: "select" | "update" | "insert" = "select";
    let patch: Row = {};
    let counting = false;
    const filters: Array<(r: Row) => boolean> = [];
    const run = async (single: boolean) => {
      const rows = (tables[table] ??= []);
      if (op === "insert") {
        rows.push({ ...patch });
        return { data: null, error: null };
      }
      if (op === "update") hooks.beforeUpdate?.(table);
      const hit = rows.filter((r) => filters.every((f) => f(r)));
      if (op === "update") hit.forEach((r) => Object.assign(r, patch));
      if (counting) return { data: null, count: hit.length, error: null };
      const data = hit.map((r) => ({ ...r }));
      return { data: single ? (data[0] ?? null) : data, error: null };
    };
    const builder = {
      select(_columns?: string, options?: { count?: string; head?: boolean }) {
        if (op === "select") counting = options?.count === "exact";
        return builder;
      },
      update(values: Row) {
        op = "update";
        patch = values;
        return builder;
      },
      insert(values: Row) {
        op = "insert";
        patch = values;
        return builder;
      },
      eq(key: string, value: unknown) {
        filters.push((r) => r[key] === value);
        return builder;
      },
      is(key: string, value: unknown) {
        filters.push((r) => (r[key] ?? null) === value);
        return builder;
      },
      gt(key: string, value: string) {
        filters.push((r) => String(r[key]) > value);
        return builder;
      },
      maybeSingle: () => run(true),
      then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => run(false).then(resolve, reject),
    };
    return builder;
  };
  return { client: { from }, hooks };
}

function signUp(overrides: Row = {}): Row {
  return {
    id: SIGNUP,
    pay_token: TOKEN,
    status: "paid",
    event_slug: EVENT,
    user_id: FRIEND_ACCOUNT,
    contact_email: "student@example.com",
    discord_user_id: FRIEND_DISCORD,
    discord_username: "friend_discord",
    discord_joined_at: EARLIER,
    discord_error: null,
    linked_at: EARLIER,
    hackathon_event_registration_members: [{ id: MEMBER_ROW, position: 1 }],
    ...overrides,
  };
}

function owner(overrides: Partial<User> = {}): User {
  return {
    id: OWNER,
    email: "Student@Example.com",
    email_confirmed_at: EARLIER,
    identities: [],
    ...overrides,
  } as unknown as User;
}

let tables: Record<string, Row[]>;
let db: ReturnType<typeof fakeDb>;
const unlinkIdentity = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  tables = {
    hackathon_event_registrations: [signUp()],
    elemental_members: [{ id: "m1", edition: "el-1", registration_member_id: MEMBER_ROW, discord_user_id: FRIEND_DISCORD, team_id: "team-1", element_pick: "fire" }],
    elemental_audit: [],
    hackathon_discord_link_states: [],
  };
  db = fakeDb(tables);
  jest.mocked(createAdminClient).mockReturnValue(db.client as never);
  unlinkIdentity.mockResolvedValue({ data: {}, error: null });
  jest.mocked(createClient).mockResolvedValue({ auth: { unlinkIdentity } } as never);
  jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true, remaining: 2, resetAt: new Date() });
  jest.mocked(elementalGuild).mockReturnValue({ config: { botToken: "bot", guildId: "guild-1" }, roleId: "role-1" });
  jest.mocked(guildFetch).mockResolvedValue(new Response(null, { status: 204 }));
});

const reg = () => tables.hackathon_event_registrations[0];
/** The proof the email-code verify sets, for this sign-up and the owner's account. */
const proofFor = (registrationId = SIGNUP, userId = OWNER, now?: Date) => issueUnlinkProof(registrationId, userId, now);
const member = () => tables.elemental_members[0];

function expectNothingChanged() {
  expect(reg()).toEqual(signUp());
  expect(member().team_id).toBe("team-1");
  expect(tables.elemental_audit).toHaveLength(0);
  expect(guildFetch).not.toHaveBeenCalled();
}

describe("isContactOwner", () => {
  it("matches the verified email, ignoring case and spaces", () => {
    expect(isContactOwner(owner(), " student@example.com ")).toBe(true);
    expect(isContactOwner(owner({ email_confirmed_at: undefined }), "student@example.com")).toBe(false);
    expect(isContactOwner(owner({ email: "friend@example.com" }), "student@example.com")).toBe(false);
    expect(isContactOwner(null, "student@example.com")).toBe(false);
    expect(isContactOwner(owner(), null)).toBe(false);
  });
});

describe("unlinkElementalDiscord", () => {
  it("refuses the pay link without a session", async () => {
    expect(await unlinkElementalDiscord(TOKEN, null, await proofFor())).toBe("signed_out");
    expectNothingChanged();
  });

  it("refuses an account that isn't the sign-up's email, including the account holding it", async () => {
    const holder = owner({ id: FRIEND_ACCOUNT, email: "friend@example.com" });
    expect(await unlinkElementalDiscord(TOKEN, holder, await proofFor(SIGNUP, FRIEND_ACCOUNT))).toBe("not_owner");
    expect(await unlinkElementalDiscord(TOKEN, owner({ email_confirmed_at: undefined }), await proofFor())).toBe("not_owner");
    expectNothingChanged();
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  it("refuses a signed-in contact-email session with no proof from the email code", async () => {
    // An account for the email may exist without anyone having read the mailbox (Supabase autoconfirm).
    expect(await unlinkElementalDiscord(TOKEN, owner(), null)).toBe("no_proof");
    expect(await unlinkElementalDiscord(TOKEN, owner(), "x".repeat(43))).toBe("no_proof");
    expectNothingChanged();
  });

  it("refuses an expired proof", async () => {
    const old = new Date(Date.now() - (UNLINK_PROOF_TTL_SECONDS + 60) * 1000);
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor(SIGNUP, OWNER, old))).toBe("no_proof");
    expectNothingChanged();
  });

  it("refuses a spent proof", async () => {
    const proof = await proofFor();
    expect(await consumeUnlinkProof(proof, SIGNUP, OWNER)).toBe(true);
    expect(await unlinkElementalDiscord(TOKEN, owner(), proof)).toBe("no_proof");
    expectNothingChanged();
  });

  it("refuses a proof for another sign-up or another account", async () => {
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor("55555555-5555-4555-8555-555555555555"))).toBe("no_proof");
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor(SIGNUP, FRIEND_ACCOUNT))).toBe("no_proof");
    expectNothingChanged();
  });

  it("spends the proof: the same one can't unlink twice", async () => {
    const proof = await proofFor();
    expect(await unlinkElementalDiscord(TOKEN, owner(), proof)).toBe("unlinked");
    tables.hackathon_event_registrations[0] = signUp({ user_id: OWNER });
    expect(await unlinkElementalDiscord(TOKEN, owner(), proof)).toBe("no_proof");
  });

  it("only offers the button to the contact email holding a live proof, without spending it", async () => {
    const proof = await proofFor();
    expect(await viewerCanUnlink(TOKEN, owner(), proof)).toBe(true);
    expect(await viewerCanUnlink(TOKEN, owner(), null)).toBe(false);
    expect(await viewerCanUnlink(TOKEN, owner({ email: "friend@example.com" }), proof)).toBe(false);
    expect(await unlinkElementalDiscord(TOKEN, owner(), proof)).toBe("unlinked");
  });

  it("gives the sign-up back to its email's account, clears the island team, takes the role off and audits it", async () => {
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor())).toBe("unlinked");

    expect(reg()).toMatchObject({
      user_id: OWNER,
      linked_at: EARLIER,
      discord_user_id: null,
      discord_username: null,
      discord_joined_at: null,
      discord_error: null,
    });
    // Kept with its Discord, so the right Discord's link returns 'relinked' and restores the team.
    expect(member()).toMatchObject({ team_id: null, discord_user_id: FRIEND_DISCORD, registration_member_id: MEMBER_ROW, element_pick: "fire" });
    expect(tables.elemental_audit).toEqual([
      {
        edition: "el-1",
        actor: null,
        action: UNLINK_AUDIT_ACTION,
        target: FRIEND_DISCORD,
        detail: { registration_id: SIGNUP, island: "cleared", role: "removed", identity: "none" },
      },
    ]);
    expect(guildFetch).toHaveBeenCalledTimes(1);
    expect(guildFetch).toHaveBeenCalledWith(
      { botToken: "bot", guildId: "guild-1" },
      `/members/${FRIEND_DISCORD}/roles/role-1`,
      { method: "DELETE" },
      expect.any(String),
    );
    expect(checkRateLimit).toHaveBeenCalledWith(expect.stringContaining(SIGNUP), expect.any(Number));
    expect(unlinkIdentity).not.toHaveBeenCalled();
  });

  it("takes the old Discord off the owner's own account when it was linked there", async () => {
    tables.hackathon_event_registrations[0] = signUp({ user_id: OWNER });
    const identity = { provider: "discord", id: FRIEND_DISCORD, identity_id: "identity-1" };
    const user = owner({ identities: [{ provider: "email", id: OWNER }, identity] as never });
    expect(await unlinkElementalDiscord(TOKEN, user, await proofFor())).toBe("unlinked");
    expect(reg()).toMatchObject({ user_id: OWNER, discord_user_id: null });
    expect(unlinkIdentity).toHaveBeenCalledWith(identity);
  });

  it("changes nothing else when the compare-and-set loses a race", async () => {
    db.hooks.beforeUpdate = (table) => {
      if (table === "hackathon_event_registrations") reg().discord_user_id = "100000000000000009";
    };
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor())).toBe("changed");
    expect(reg()).toMatchObject({ user_id: FRIEND_ACCOUNT, discord_user_id: "100000000000000009" });
    expect(member().team_id).toBe("team-1");
    expect(tables.elemental_audit).toHaveLength(0);
    expect(guildFetch).not.toHaveBeenCalled();
  });

  it("keeps the role when another paid sign-up for the event holds that Discord", async () => {
    tables.hackathon_event_registrations.push(
      signUp({ id: "other-signup", pay_token: "f".repeat(32), user_id: FRIEND_ACCOUNT, contact_email: "friend@example.com" }),
    );
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor())).toBe("unlinked");
    expect(reg()).toMatchObject({ user_id: OWNER, discord_user_id: null });
    expect(guildFetch).not.toHaveBeenCalled();
    expect(tables.elemental_audit[0]).toMatchObject({ detail: expect.objectContaining({ role: "kept" }) });
  });

  it("still unlinks when Discord refuses the role removal", async () => {
    jest.mocked(guildFetch).mockResolvedValue(new Response("nope", { status: 500 }));
    jest.spyOn(console, "error").mockImplementation(() => {});
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor())).toBe("unlinked");
    expect(tables.elemental_audit[0]).toMatchObject({ detail: expect.objectContaining({ role: "error" }) });
  });

  it("stops at the rate limit before writing anything", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: false, remaining: 0, resetAt: new Date() });
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor())).toBe("rate_limited");
    expectNothingChanged();
  });

  it("says there is nothing to undo when no Discord is linked", async () => {
    tables.hackathon_event_registrations[0] = signUp({ user_id: OWNER, discord_user_id: null, discord_username: null });
    expect(await unlinkElementalDiscord(TOKEN, owner(), await proofFor())).toBe("no_discord");
    expect(guildFetch).not.toHaveBeenCalled();
  });
});
