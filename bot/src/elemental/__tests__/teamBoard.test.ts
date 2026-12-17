/**
 * @jest-environment node
 */
import { BOARD_COPY } from "../../../../lib/elemental/board/copy";
import { normalizeSettings, type ElementalRuntime } from "../context";
import { CANVAS } from "../copy/canvas";
import { setMemberRolesPortFactory } from "../staffcheck";
import { BOARD_ACCESS_FN, BOARD_ENSURE_FN, BOARD_RESYNC_MS, forgetBoardSyncs, forgetStaffAccess, staffAccess, STAFF_IDS_FN, syncTeamBoard } from "../teamBoard";

// Made-up ids only.
const GUILD = "100000000000000001";
const ROLE = {
  host: "300000000000000001",
  helper: "300000000000000002",
  mentor: "300000000000000003",
  judge: "300000000000000004",
  safety: "300000000000000005",
  paid: "300000000000000006",
};
const user = (n: number) => `2000000000000${String(n).padStart(5, "0")}`;
const settings = normalizeSettings({ guild_id: GUILD, edition: "elemental-dryrun", edition_kind: "rehearsal", roles: ROLE }, GUILD)!;
const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const OWNER = "00000000-0000-4000-8000-0000000000a0";
const BOARD = "00000000-0000-4000-8000-0000000000b1";

const STAFF_ROLES: Record<string, string[]> = {
  [user(90)]: [ROLE.host],
  [user(91)]: [ROLE.safety],
  [user(92)]: [ROLE.helper],
  [user(93)]: [ROLE.mentor],
  [user(94)]: [ROLE.judge],
  [user(95)]: [ROLE.judge, ROLE.mentor],
};

function runtime(ensureReplies: unknown[]) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const emitted: unknown[] = [];
  const rt = {
    api: {
      async call(fn: string, ...args: unknown[]) {
        calls.push({ fn, args });
        if (fn === BOARD_ENSURE_FN) return ensureReplies.shift();
        if (fn === BOARD_ACCESS_FN) return { editors: 0, viewers: 0, removed: 0, unlinked: 0 };
        throw new Error(`unexpected ${fn}`);
      },
      async rows(fn: string) {
        calls.push({ fn, args: [] });
        if (fn === STAFF_IDS_FN) return Object.keys(STAFF_ROLES).map((id) => ({ elemental_bot_staff_ids: id }));
        return [];
      },
    },
    events: { emit: async (_name: string, payload: unknown) => void emitted.push(payload) },
  } as unknown as ElementalRuntime;
  setMemberRolesPortFactory(rt, () => ({ roles: async (id) => STAFF_ROLES[id] ?? null }));
  return { rt, calls, emitted };
}

const made = { needs_frame: false, board_id: BOARD, frame_id: `elemental-${TEAM}`, label: "fire-12", slot: 12, edition: "elemental-dryrun", created: false, renamed: false, linked: false };

describe("team board", () => {
  test("staff: Host and Safety edit, Helper and Mentor view, Judge never", () => {
    const roles = Object.entries(STAFF_ROLES).map(([id, held]) => [id, held] as const);
    expect(staffAccess(settings, [...roles, [user(96), null]])).toEqual({ edit: [user(90), user(91)], view: [user(92), user(93), user(95)] });
  });

  test("first sync: builds the frame for the owner SQL names, then makes the board and announces the link", async () => {
    const { rt, calls, emitted } = runtime([
      { needs_frame: true, owner_id: OWNER, frame_id: `elemental-${TEAM}`, label: "fire-12", created: false, renamed: false, linked: false },
      { ...made, created: true, linked: true },
    ]);
    const out = await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM, slot: 12 }, [user(1), user(2)]);
    expect(out).toMatchObject({ ok: true, boardId: BOARD, created: true, linked: true });
    const ensures = calls.filter((c) => c.fn === BOARD_ENSURE_FN);
    expect(ensures[0].args).toEqual([GUILD, TEAM, null]);
    const frame = JSON.parse(ensures[1].args[2] as string) as { id: string; type: string; customData: Record<string, unknown> }[];
    expect(frame.find((e) => e.type === "frame")?.customData).toMatchObject({ owner: OWNER, elementalTeam: TEAM, elementalLabel: "fire-12" });
    const access = calls.find((c) => c.fn === BOARD_ACCESS_FN)!;
    expect(access.args).toEqual([GUILD, TEAM, [user(1), user(2), user(90), user(91)], [user(92), user(93), user(95)]]);
    expect(emitted).toEqual([expect.objectContaining({ teamId: TEAM, boardId: BOARD, frameId: `elemental-${TEAM}`, via: "staff" })]);
    forgetStaffAccess(rt);
  });

  test("a team with one student: the student edits, every staff role only views (no adult writes to a lone student)", async () => {
    const { rt, calls, emitted } = runtime([made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [user(1)]);
    const access = calls.find((c) => c.fn === BOARD_ACCESS_FN)!;
    expect(access.args[2]).toEqual([user(1)]);
    expect(access.args[3]).toEqual([user(90), user(91), user(92), user(93), user(95)]);
    expect(emitted).toEqual([]);
  });

  test("never throws: a failure is reported, not raised", async () => {
    const { rt } = runtime([]);
    (rt.api as { call: unknown }).call = async () => {
      throw Object.assign(new Error("boom"), { code: "el:no_board_owner" });
    };
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [])).resolves.toEqual({ ok: false, reason: "el:no_board_owner" });
    expect(spy.mock.calls[0][0]).not.toMatch(/fire|TEAM|2000/);
    spy.mockRestore();
  });

  test("access is still set when keeping the board fails (never fails open)", async () => {
    const { rt, calls } = runtime([]);
    const call = rt.api.call.bind(rt.api);
    (rt.api as { call: unknown }).call = async (fn: string, ...args: unknown[]) => {
      if (fn === BOARD_ENSURE_FN) throw Object.assign(new Error("el:frame_gone"), { code: "frame_gone" });
      return call(fn, ...args);
    };
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const out = await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [user(1), user(2)]);
    expect(out).toEqual({ ok: false, reason: "frame_gone" });
    expect(calls.find((c) => c.fn === BOARD_ACCESS_FN)?.args[2]).toEqual([user(1), user(2), user(90), user(91)]);
    spy.mockRestore();
    forgetStaffAccess(rt);
  });

  test("staff roles are read once per few minutes, not per team", async () => {
    const { rt, calls } = runtime([made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [user(1), user(2)]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [user(1), user(2)]);
    expect(calls.filter((c) => c.fn === STAFF_IDS_FN)).toHaveLength(1);
  });
});

describe("team board: the audit skips boards that have not changed", () => {
  const T0 = 1_000_000;
  const boardCalls = (calls: { fn: string }[]) => calls.filter((c) => c.fn === BOARD_ENSURE_FN || c.fn === BOARD_ACCESS_FN).length;
  const pair = [user(1), user(2)];

  function audited(ensureReplies: unknown[]) {
    const out = runtime(ensureReplies);
    forgetStaffAccess(out.rt);
    forgetBoardSyncs(out.rt);
    return out;
  }

  test("same editors and viewers: the second audit makes no board call", async () => {
    const { rt, calls } = audited([made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    expect(boardCalls(calls)).toBe(2);
    const out = await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [user(2), user(1)], { audit: true, now: T0 + 60_000 });
    expect(out).toMatchObject({ ok: true, boardId: BOARD, skipped: true });
    expect(boardCalls(calls)).toBe(2);
  });

  test("someone joins or leaves: the audit calls again", async () => {
    const { rt, calls } = audited([made, made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [...pair, user(3)], { audit: true, now: T0 + 1 });
    expect(boardCalls(calls)).toBe(4);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, [user(1)], { audit: true, now: T0 + 2 });
    expect(calls.filter((c) => c.fn === BOARD_ACCESS_FN).at(-1)?.args[2]).toEqual([user(1)]);
  });

  test("event-driven syncs always call, even when nothing changed", async () => {
    const { rt, calls } = audited([made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair);
    expect(boardCalls(calls)).toBe(4);
  });

  test("after BOARD_RESYNC_MS the audit calls again as a safety net", async () => {
    const { rt, calls } = audited([made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 + BOARD_RESYNC_MS });
    expect(boardCalls(calls)).toBe(4);
  });

  test("a failed sync is forgotten: the next audit calls (never fails open)", async () => {
    const { rt, calls } = audited([made, made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    const call = rt.api.call.bind(rt.api);
    (rt.api as { call: unknown }).call = async (fn: string, ...args: unknown[]) => {
      if (fn === BOARD_ACCESS_FN) throw Object.assign(new Error("timeout"), { code: "57014" });
      return call(fn, ...args);
    };
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair);
    spy.mockRestore();
    (rt.api as { call: unknown }).call = call;
    const before = boardCalls(calls);
    const out = await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 + 1 });
    expect(out.ok && out.skipped).toBeFalsy();
    expect(boardCalls(calls)).toBe(before + 2);
  });

  test("people not yet signed in with Discord: the audit keeps calling so they get in once they sign in", async () => {
    const { rt, calls } = audited([made, made]);
    const call = rt.api.call.bind(rt.api);
    (rt.api as { call: unknown }).call = async (fn: string, ...args: unknown[]) =>
      fn === BOARD_ACCESS_FN ? (calls.push({ fn, args }), { editors: 1, viewers: 0, removed: 0, unlinked: 1 }) : call(fn, ...args);
    const spy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 + 1 });
    spy.mockRestore();
    expect(calls.filter((c) => c.fn === BOARD_ACCESS_FN)).toHaveLength(2);
  });

  test("teams and guilds are remembered apart", async () => {
    const OTHER = "0f8b7c1e-1111-4222-8333-777788889999";
    const { rt, calls } = audited([made, made]);
    await syncTeamBoard(rt, GUILD, settings, { team_id: TEAM }, pair, { audit: true, now: T0 });
    await syncTeamBoard(rt, GUILD, settings, { team_id: OTHER }, pair, { audit: true, now: T0 + 1 });
    expect(boardCalls(calls)).toBe(4);
  });
});

describe("the team board's pinned message", () => {
  it("quotes Big's line under the PassionSeed icon, says how to use the board and who can open it", () => {
    const post = CANVAS.pinPost({ slot: 3, url: "https://passionseed.org/whiteboard/x", who: null, teamBoard: true, icon: "<:pseed:123>" });
    expect(post.split("\n")[0]).toMatch(/^\*\*ไวท์บอร์ดของทีม\*\*/);
    expect(post).toContain(`> <:pseed:123> ${BOARD_COPY.use.quote}`);
    for (const line of Object.values(BOARD_COPY.use)) expect(post).toContain(line);
    expect(CANVAS.pinPost({ slot: 3, url: "u", who: null, teamBoard: true })).toContain(`> 🌱 ${BOARD_COPY.use.quote}`);
    expect(post).toContain("เข้า Discord ด้วยบัญชีของเรา");
    // Bot notes show live on an open board now, so no "reload" line.
    expect(post).not.toContain("รีโหลด");
  });
});
