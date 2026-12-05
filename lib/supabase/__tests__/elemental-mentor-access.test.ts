/**
 * Who may open the mentors' team boards page: Host, Safety, Helper or Mentor
 * in the edition's Discord server (the people the bot puts on every board),
 * or a site admin. Everyone else is refused.
 */
import type { User } from "@supabase/supabase-js";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));

import { checkMentorAccess, holdsTeamViewRole, type MentorAccessDeps } from "../elemental-mentor-access";

const ROLE_IDS = {
  host: "100000000000000001",
  safety: "100000000000000002",
  helper: "100000000000000003",
  mentor: "100000000000000004",
  judge: "100000000000000005",
  paid: "100000000000000006",
  water: "100000000000000007",
};
const GUILD = "200000000000000000";
const DISCORD_ID = "300000000000000000";

const user = (discord = true): User =>
  ({
    id: "user-1",
    identities: discord ? [{ provider: "discord", id: DISCORD_ID, identity_data: {} }] : [{ provider: "google", id: "g-1", identity_data: {} }],
  }) as unknown as User;

const deps = (over: Partial<MentorAccessDeps> & { roles?: string[] | "not_member" } = {}): MentorAccessDeps => ({
  isAdmin: async () => false,
  guild: async () => ({ guildId: GUILD, roleIds: ROLE_IDS }),
  memberRoles: async () => over.roles ?? [],
  ...over,
});

describe("checkMentorAccess", () => {
  it("lets in Mentor, Helper, Host and Safety", async () => {
    for (const key of ["mentor", "helper", "host", "safety"] as const) {
      await expect(checkMentorAccess(user(), "elemental-2026", deps({ roles: [ROLE_IDS[key]] }))).resolves.toEqual({ ok: true, via: "discord" });
    }
  });

  it("refuses a student, a judge-only member and an element role", async () => {
    for (const roles of [[ROLE_IDS.paid, ROLE_IDS.water], [ROLE_IDS.judge], []]) {
      await expect(checkMentorAccess(user(), "elemental-2026", deps({ roles }))).resolves.toEqual({ ok: false, reason: "no_role" });
    }
  });

  it("refuses someone signed out, without Discord, or not in the server", async () => {
    await expect(checkMentorAccess(null, "elemental-2026", deps())).resolves.toEqual({ ok: false, reason: "signed_out" });
    await expect(checkMentorAccess(user(false), "elemental-2026", deps())).resolves.toEqual({ ok: false, reason: "no_discord" });
    await expect(checkMentorAccess(user(), "elemental-2026", deps({ roles: "not_member" }))).resolves.toEqual({ ok: false, reason: "not_member" });
  });

  it("lets site admins in without asking Discord", async () => {
    const memberRoles = jest.fn();
    await expect(checkMentorAccess(user(false), "elemental-2026", deps({ isAdmin: async () => true, memberRoles }))).resolves.toEqual({
      ok: true,
      via: "admin",
    });
    expect(memberRoles).not.toHaveBeenCalled();
  });

  it("fails closed when the server isn't set up or Discord can't answer", async () => {
    await expect(checkMentorAccess(user(), "elemental-2026", deps({ guild: async () => null }))).resolves.toEqual({ ok: false, reason: "unavailable" });
    const down = deps({
      memberRoles: async () => {
        throw new Error("discord");
      },
    });
    await expect(checkMentorAccess(user(), "elemental-2026", down)).resolves.toEqual({ ok: false, reason: "unavailable" });
  });
});

describe("holdsTeamViewRole", () => {
  it("ignores role ids that are missing or malformed in the settings", () => {
    expect(holdsTeamViewRole(["x"], { mentor: "x" })).toBe(false);
    expect(holdsTeamViewRole([ROLE_IDS.mentor], {})).toBe(false);
  });
});

describe("the Discord check", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    delete process.env.DISCORD_BOT_TOKEN;
  });

  it("gives up after DISCORD_TIMEOUT_MS and refuses", async () => {
    process.env.DISCORD_BOT_TOKEN = "test-token";
    let signal: AbortSignal | undefined;
    global.fetch = jest.fn((_url: unknown, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return Promise.reject(Object.assign(new Error("aborted"), { name: "TimeoutError" }));
    }) as unknown as typeof fetch;
    const { defaultMentorDeps, DISCORD_TIMEOUT_MS } = await import("../elemental-mentor-access");
    const access = await checkMentorAccess(user(), "elemental-2026", { ...defaultMentorDeps, isAdmin: async () => false, guild: async () => ({ guildId: GUILD, roleIds: ROLE_IDS }) });
    expect(access).toEqual({ ok: false, reason: "unavailable" });
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(DISCORD_TIMEOUT_MS).toBeLessThanOrEqual(5_000);
  });
});
