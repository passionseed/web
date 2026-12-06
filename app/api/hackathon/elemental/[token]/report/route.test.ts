/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const getRegistrationByToken = jest.fn();
const teamRosterSignups = jest.fn();
const createMemberReport = jest.fn();
const reportsSentSince = jest.fn();
const markReportNotified = jest.fn();
const notifyStaffOfMemberReport = jest.fn();

jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  getRegistrationByToken: (...args: unknown[]) => getRegistrationByToken(...args),
  teamRosterSignups: (...args: unknown[]) => teamRosterSignups(...args),
}));
jest.mock("@/lib/supabase/hackathon-member-reports", () => {
  class MemberReportsNotSetUpError extends Error {}
  return {
    MemberReportsNotSetUpError,
    createMemberReport: (...args: unknown[]) => createMemberReport(...args),
    reportsSentSince: (...args: unknown[]) => reportsSentSince(...args),
    markReportNotified: (...args: unknown[]) => markReportNotified(...args),
  };
});
jest.mock("@/lib/hackathon/elemental/member-report-discord", () => ({
  notifyStaffOfMemberReport: (...args: unknown[]) => notifyStaffOfMemberReport(...args),
}));

import { MemberReportsNotSetUpError } from "@/lib/supabase/hackathon-member-reports";

import { POST } from "./route";

const TOKEN = "a".repeat(32);
const URL = `http://localhost/api/hackathon/elemental/${TOKEN}/report`;

const reg = { id: "reg-a", status: "paid", team: { id: "team-1", name: "ไฟป่า" } };
const roster = [
  { registrationId: "reg-a", name: "มิว" },
  { registrationId: "reg-b", name: "ต้น" },
];

async function post(payload: unknown, headers: Record<string, string> = { origin: "http://localhost" }) {
  const req = new NextRequest(URL, { method: "POST", body: JSON.stringify(payload), headers });
  const res = await POST(req, { params: Promise.resolve({ token: TOKEN }) });
  return { status: res.status, json: await res.json() };
}

beforeEach(() => {
  jest.clearAllMocks();
  getRegistrationByToken.mockResolvedValue(reg);
  teamRosterSignups.mockResolvedValue(roster);
  reportsSentSince.mockResolvedValue(0);
  createMemberReport.mockResolvedValue({ state: "created", id: "rep-1" });
  notifyStaffOfMemberReport.mockResolvedValue(true);
  markReportNotified.mockResolvedValue(undefined);
});

it("saves the report about the teammate at that place and pings staff with the team and reason only", async () => {
  const res = await post({ index: 1, name: "ต้น", reason: "not_working", note: "  ไม่ตอบแชทเลย  " });
  expect(res).toEqual({ status: 200, json: { ok: true } });
  expect(createMemberReport).toHaveBeenCalledWith({
    eventSlug: "elemental-2026",
    teamId: "team-1",
    reporterId: "reg-a",
    reportedId: "reg-b",
    reportedName: "ต้น",
    reason: "not_working",
    note: "ไม่ตอบแชทเลย",
  });
  expect(notifyStaffOfMemberReport).toHaveBeenCalledWith({
    teamId: "team-1",
    teamName: "ไฟป่า",
    reason: "not_working",
    adminUrl: "http://localhost/admin/hackathon/elemental/teams#reports",
  });
  expect(markReportNotified).toHaveBeenCalledWith("rep-1");
});

it("keeps the report when the Discord ping fails", async () => {
  notifyStaffOfMemberReport.mockResolvedValue(false);
  expect((await post({ index: 1, name: "ต้น", reason: "other" })).status).toBe(200);
  expect(markReportNotified).not.toHaveBeenCalled();
});

it("does nothing new for a second report about the same teammate", async () => {
  createMemberReport.mockResolvedValue({ state: "already" });
  expect(await post({ index: 1, name: "ต้น", reason: "other" })).toEqual({ status: 200, json: { ok: true, already: true } });
  expect(notifyStaffOfMemberReport).not.toHaveBeenCalled();
});

it("refuses yourself, a place that changed, and a sign-up on no team", async () => {
  expect(await post({ index: 0, name: "มิว", reason: "other" })).toEqual({ status: 409, json: { error: "teammate_not_found" } });
  expect(await post({ index: 1, name: "ฝน", reason: "other" })).toEqual({ status: 409, json: { error: "teammate_not_found" } });
  getRegistrationByToken.mockResolvedValue({ ...reg, team: null });
  expect(await post({ index: 1, name: "ต้น", reason: "other" })).toEqual({ status: 409, json: { error: "not_in_team" } });
  expect(createMemberReport).not.toHaveBeenCalled();
});

it("refuses a cancelled sign-up, an unknown token and a cross-site request", async () => {
  getRegistrationByToken.mockResolvedValue({ ...reg, status: "cancelled" });
  expect((await post({ index: 1, name: "ต้น", reason: "other" })).status).toBe(403);
  getRegistrationByToken.mockResolvedValue(null);
  expect((await post({ index: 1, name: "ต้น", reason: "other" })).status).toBe(404);
  getRegistrationByToken.mockResolvedValue(reg);
  expect((await post({ index: 1, name: "ต้น", reason: "other" }, { origin: "https://evil.example" })).status).toBe(403);
  expect(createMemberReport).not.toHaveBeenCalled();
});

it("refuses a bad reason, a note over the limit, and too many reports in a day", async () => {
  expect((await post({ index: 1, name: "ต้น", reason: "mean" })).status).toBe(400);
  expect(await post({ index: 1, name: "ต้น", reason: "other", note: "ก".repeat(501) })).toEqual({ status: 400, json: { error: "note_too_long" } });
  reportsSentSince.mockResolvedValue(10);
  expect(await post({ index: 1, name: "ต้น", reason: "other" })).toEqual({ status: 429, json: { error: "too_many" } });
  expect(createMemberReport).not.toHaveBeenCalled();
});

it("says not_set_up before the migration", async () => {
  createMemberReport.mockRejectedValue(new MemberReportsNotSetUpError());
  expect(await post({ index: 1, name: "ต้น", reason: "other" })).toEqual({ status: 503, json: { error: "not_set_up" } });
});
