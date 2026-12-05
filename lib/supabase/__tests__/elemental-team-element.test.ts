/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));

type Row = Record<string, unknown> | null;
const tables: Record<string, Row> = {};
const rpc = jest.fn();
const setHackathonTeamElement = jest.fn();

/** A chain that answers maybeSingle() with the table's one row. */
function from(table: string) {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "not", "range"]) chain[m] = () => chain;
  chain.maybeSingle = async () => ({ data: tables[table] ?? null, error: null });
  return chain;
}

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: () => ({ from, rpc: (...a: unknown[]) => rpc(...a) }) }));
jest.mock("../elemental-bridge", () => ({ setHackathonTeamElement: (...a: unknown[]) => setHackathonTeamElement(...a) }));

import { candidateSlots } from "@/lib/elemental/island/sectors";

import { changeTeamElement, teamElementNow } from "../elemental-team-element";

const GUILD = "111111111111111111";
const STUDENT = "222222222222222222";
const input = { registrationId: "reg-1", teamId: "web-team-1", element: "water" as const };

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(tables)) delete tables[k];
  tables.elemental_settings = { guild_id: GUILD };
  tables.hackathon_event_registrations = { discord_user_id: STUDENT };
  rpc.mockResolvedValue({ data: { team_id: "isl-1" }, error: null });
  setHackathonTeamElement.mockResolvedValue({ state: "set", element: "water", setBy: "team" });
});

it("a team not on the island only changes its web pick", async () => {
  expect(await changeTeamElement(input)).toEqual({ state: "set", element: "water", island: false });
  expect(rpc).not.toHaveBeenCalled();
  expect(setHackathonTeamElement).toHaveBeenCalledWith("web-team-1", "water", "team");
});

it("a team on the island moves its plot, as the student, then flags its rooms and follows on the web", async () => {
  tables.elemental_teams = { id: "isl-1", element: "fire", slot: 42, status: "active", handin_url: null };
  expect(await changeTeamElement(input)).toEqual({ state: "set", element: "water", island: true });
  expect(rpc).toHaveBeenNthCalledWith(1, "elemental_bot_team_set_element", {
    p_guild_id: GUILD,
    p_actor: STUDENT,
    p_slot: 42,
    p_element: "water",
    p_candidate_slots: candidateSlots("water"),
  });
  expect(rpc).toHaveBeenNthCalledWith(2, "elemental_bot_team_flag_reconcile", { p_guild_id: GUILD, p_team_id: "isl-1" });
  expect(setHackathonTeamElement).toHaveBeenCalledWith("web-team-1", "water", "team");
});

it("a sign-up with no Discord is audited as the guild, so the move still shows it came from the web", async () => {
  tables.elemental_teams = { id: "isl-1", element: "fire", slot: 42, status: "active", handin_url: null };
  tables.hackathon_event_registrations = { discord_user_id: null };
  await changeTeamElement(input);
  expect(rpc.mock.calls[0][1]).toMatchObject({ p_actor: GUILD });
});

it("the same element on the island leaves the island alone", async () => {
  tables.elemental_teams = { id: "isl-1", element: "water", slot: 42, status: "active", handin_url: null };
  await changeTeamElement(input);
  expect(rpc).not.toHaveBeenCalled();
  expect(setHackathonTeamElement).toHaveBeenCalled();
});

it("refuses a team that handed in, changing nothing", async () => {
  tables.elemental_teams = { id: "isl-1", element: "fire", slot: 42, status: "active", handin_url: "https://example.com/x" };
  expect(await changeTeamElement(input)).toEqual({ state: "handed_in" });
  expect(rpc).not.toHaveBeenCalled();
  expect(setHackathonTeamElement).not.toHaveBeenCalled();
});

it("throws when the island refuses, before touching the web row", async () => {
  tables.elemental_teams = { id: "isl-1", element: "fire", slot: 42, status: "active", handin_url: null };
  rpc.mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "no_free_slot" } });
  await expect(changeTeamElement(input)).rejects.toThrow("elemental_bot_team_set_element");
  expect(setHackathonTeamElement).not.toHaveBeenCalled();
});

it("reads the island's element before the web pick", () => {
  expect(teamElementNow({ id: "i", element: "air", slot: 1, status: "active", handedIn: false }, { element: "fire" })).toBe("air");
  expect(teamElementNow(null, { element: "fire" })).toBe("fire");
  expect(teamElementNow(null, { element: null })).toBeNull();
});
