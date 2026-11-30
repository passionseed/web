/** @jest-environment node */

import { b2 } from "@/lib/backblaze";
import { createOwnerMentorProfile, findMentorByEmail, findMentorById } from "@/lib/hackathon/mentor-db";

import type { OwnerConfirmRecord } from "../owner-confirm";
import { MentorEmailInUseError, ensureOwnerMentor } from "../owner-mentor-store";

jest.mock("@/lib/backblaze", () => ({
  b2: { publicUrl: (key: string) => `https://bucket.test/${key}`, putText: jest.fn() },
}));
jest.mock("@/lib/hackathon/mentor-db", () => ({
  createOwnerMentorProfile: jest.fn(),
  findMentorByEmail: jest.fn(),
  findMentorById: jest.fn(),
  getMentorAvailability: jest.fn(),
  getMentorBookings: jest.fn(),
  replaceMentorAvailability: jest.fn(),
  setMentorAcceptingBookings: jest.fn(),
}));

const ORG = "test-org-ab12";
const EXISTING = { id: "11111111-1111-4111-8111-111111111111", email: "mentor@example.com", is_approved: true };
const CREATED = { id: "22222222-2222-4222-8222-222222222222", email: "mentor@example.com", is_approved: false };
const LINKED = { id: "33333333-3333-4333-8333-333333333333", email: "someone@example.com", is_approved: true };

const record: OwnerConfirmRecord = {
  v: 1,
  org: ORG,
  element: "water",
  name: "Test Owner",
  title: "Researcher",
  credit: "Test Org",
  email: "mentor@example.com",
  roles: { clip: false, judge: false, demoDay: false, mentor: true },
  terms: [],
  savedAt: "2026-11-30T00:00:00.000Z",
};

const profiles: Record<string, unknown> = { [EXISTING.id]: EXISTING, [CREATED.id]: CREATED, [LINKED.id]: LINKED };

/** The org → mentor link file in the bucket: absent, or pointing at `mentorId`. */
function bucketLink(mentorId: string | null) {
  global.fetch = jest.fn(async () =>
    mentorId ? new Response(JSON.stringify({ mentorId }), { status: 200 }) : new Response(null, { status: 404 })
  ) as unknown as typeof fetch;
}

const writtenKeys = () => (b2.putText as jest.Mock).mock.calls.map(([key]) => key as string);

describe("ensureOwnerMentor", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    (findMentorById as jest.Mock).mockImplementation(async (id: string) => profiles[id] ?? null);
    (createOwnerMentorProfile as jest.Mock).mockResolvedValue(CREATED);
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("won't take over an existing mentor profile with an email nobody proved", async () => {
    bucketLink(null);
    (findMentorByEmail as jest.Mock).mockResolvedValue(EXISTING);

    await expect(ensureOwnerMentor(ORG, record, { selfRegistered: true, emailVerified: false })).rejects.toBeInstanceOf(
      MentorEmailInUseError
    );
    await expect(ensureOwnerMentor(ORG, record, { selfRegistered: false, emailVerified: false })).rejects.toBeInstanceOf(
      MentorEmailInUseError
    );

    expect(b2.putText).not.toHaveBeenCalled();
    expect(createOwnerMentorProfile).not.toHaveBeenCalled();
  });

  it("reuses the existing profile when the owner opened a link sent to that email", async () => {
    bucketLink(null);
    (findMentorByEmail as jest.Mock).mockResolvedValue(EXISTING);

    await expect(ensureOwnerMentor(ORG, record, { selfRegistered: true, emailVerified: true })).resolves.toBe(EXISTING);

    expect(createOwnerMentorProfile).not.toHaveBeenCalled();
    expect(writtenKeys()).toEqual([`elemental-owners/_mentors/${EXISTING.id}.json`, `elemental-owners/${ORG}/_mentor.json`]);
  });

  it("makes a new profile for an unused email, waiting for approval when self-registered", async () => {
    bucketLink(null);
    (findMentorByEmail as jest.Mock).mockResolvedValue(null);

    await expect(ensureOwnerMentor(ORG, record, { selfRegistered: true, emailVerified: false })).resolves.toBe(CREATED);

    expect((createOwnerMentorProfile as jest.Mock).mock.calls[0][0]).toMatchObject({ email: record.email, is_approved: false, org: ORG });
    expect(writtenKeys()).toContain(`elemental-owners/${ORG}/_mentor.json`);
  });

  it("approves a new profile straight away for an org the team invited", async () => {
    bucketLink(null);
    (findMentorByEmail as jest.Mock).mockResolvedValue(null);

    await ensureOwnerMentor(ORG, record, { selfRegistered: false, emailVerified: false });

    expect((createOwnerMentorProfile as jest.Mock).mock.calls[0][0]).toMatchObject({ is_approved: true });
  });

  it("keeps the org's already linked profile, whatever the email now says", async () => {
    bucketLink(LINKED.id);

    await expect(ensureOwnerMentor(ORG, record, { selfRegistered: true, emailVerified: false })).resolves.toBe(LINKED);

    expect(findMentorByEmail).not.toHaveBeenCalled();
    expect(b2.putText).not.toHaveBeenCalled();
  });
});
