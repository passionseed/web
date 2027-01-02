/** @jest-environment node */

import { notifyMentorOnDiscord } from "@/lib/discord-notify";
import { createClient } from "@/utils/supabase/server";
import { POST as cancel } from "./[id]/cancel/route";
import { POST as schedule } from "./schedule/route";

jest.mock("@/lib/consent/requireFeatureConsent", () => ({
  requireFeatureConsent: async () => ({ ok: true, userId: "student" }),
}));
jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/profile/profileFacts", () => ({
  profileFactsOf: async (id: string) => (id === STUDENT ? student : null),
}));
jest.mock("@/lib/discord-notify", () => ({
  notifyMentorOnDiscord: jest.fn(),
  formatDate: (d: string) => d,
  formatTime: (t: string) => t,
}));

const STUDENT = "student-abc123";
const student = {
  id: STUDENT,
  full_name: null,
  username: "madeup.mail",
  email: "madeup.mail@example.com",
  is_onboarded: false,
};

const tables: Record<string, (filters: Record<string, unknown>) => unknown> = {
  seed_rooms: () => ({ id: "room", join_code: "ABC", mentor_id: "mentor", seed: { title: "Seed" } }),
  seed_room_members: () => ({ room_id: "room" }),
  mentor_sessions: () => ({
    id: "s1", room_id: "room", student_id: STUDENT, mentor_id: "mentor",
    scheduled_date: "2027-01-05", scheduled_time: "10:00",
  }),
  profiles: ({ id }) =>
    id === STUDENT ? student : { discord_uid: "discord-mentor", full_name: "Example Mentor" },
};

function query(table: string) {
  const filters: Record<string, unknown> = {};
  const answer = async () => ({ data: tables[table](filters), error: null });
  const q: any = {
    select: () => q, insert: () => q, update: () => q,
    eq: (column: string, value: unknown) => ((filters[column] = value), q),
    single: answer, maybeSingle: answer,
    then: (resolve: any, reject: any) => answer().then(resolve, reject),
  };
  return q;
}

const logs: unknown[][] = [];
const realFetch = global.fetch;

beforeEach(() => {
  logs.length = 0;
  for (const level of ["log", "error"] as const) {
    jest.spyOn(console, level).mockImplementation((...args) => void logs.push(args));
  }
  jest.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: { id: STUDENT } }, error: null }) },
    from: query,
  } as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
});

it("booking: the mentor gets a neutral name, never the email part", async () => {
  jest.mocked(notifyMentorOnDiscord).mockResolvedValue({ success: true } as never);
  const response = await schedule(new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ roomId: "room", scheduledDate: "2027-01-05", scheduledTime: "10:00" }),
  }));

  expect(response.status).toBe(200);
  const sent = jest.mocked(notifyMentorOnDiscord).mock.calls[0];
  expect(sent[1]).toMatchObject({ studentName: "สมาชิก abc123" });
  expect(JSON.stringify([sent, logs])).not.toContain("madeup.mail");
});

it("cancelling: the mentor gets a neutral name and no email", async () => {
  const fetchMock = jest.fn(async (_url: string, _init: { body: string }) => ({
    ok: true, json: async () => ({ id: "dm" }),
  }));
  global.fetch = fetchMock as never;
  const response = await cancel(new Request("http://localhost", { method: "POST" }), {
    params: Promise.resolve({ id: "s1" }),
  });

  expect(response.status).toBe(200);
  const { content } = JSON.parse(fetchMock.mock.calls[1][1].body);
  expect(content).toContain("**Student:** สมาชิก abc123");
  expect(JSON.stringify([content, logs])).not.toContain("madeup.mail");
});
