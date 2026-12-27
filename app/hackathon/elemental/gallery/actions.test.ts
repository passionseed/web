/** @jest-environment node */

import { submitGalleryContact, type ContactFormState } from "./actions";

jest.mock("server-only", () => ({}));
jest.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }) }));

const mockAfterWork: Promise<unknown>[] = [];
jest.mock("next/server", () => ({ after: (fn: () => unknown) => void mockAfterWork.push(Promise.resolve(fn())) }));

const mockNotify = jest.fn(async (..._a: unknown[]) => "sent");
jest.mock("@/lib/hackathon/elemental/gallery-contact-discord", () => ({ notifyGalleryContact: (...a: unknown[]) => mockNotify(...a) }));

const mockLimit = jest.fn(async (..._a: unknown[]) => ({ allowed: true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: (...a: unknown[]) => mockLimit(...a) }));

let mockDemo = false;
jest.mock("@/lib/hackathon/elemental/demo-gate", () => ({ demoPagesAllowed: () => mockDemo }));

const ENTRY = { id: "11111111-1111-4111-8111-111111111111", projectName: "Test Project", teamName: "Test Team" };
const mockEntry = jest.fn(async (id: unknown) => (id === ENTRY.id ? ENTRY : null));
jest.mock("@/lib/supabase/elemental-gallery", () => ({ getGalleryEntry: (id: unknown) => mockEntry(id) }));

// Only the write is mocked: the public action has no way to read requests.
const mockSave = jest.fn(async (..._a: unknown[]) => {});
jest.mock("@/lib/supabase/elemental-gallery-contacts", () => ({ saveContact: (...a: unknown[]) => mockSave(...a) }));

const good = { entryId: ENTRY.id, name: "Test Visitor", email: "visitor@example.com", message: "Hello" };

async function submit(fields: Record<string, string>): Promise<ContactFormState> {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, v);
  const result = await submitGalleryContact({ status: "idle" }, data);
  await Promise.all(mockAfterWork.splice(0));
  return result;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockDemo = false;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("submitGalleryContact", () => {
  it("saves the request with the gallery's own project name, then tells staff", async () => {
    await expect(submit({ ...good, projectName: "spoofed" })).resolves.toEqual({ status: "sent" });
    expect(mockSave).toHaveBeenCalledWith(ENTRY, expect.objectContaining({ name: "Test Visitor", email: "visitor@example.com" }));
    expect(mockNotify).toHaveBeenCalledTimes(1);
  });

  it("refuses a project that isn't in the public gallery", async () => {
    await expect(submit({ ...good, entryId: "22222222-2222-4222-8222-222222222222" })).resolves.toMatchObject({ status: "error" });
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("answers typos without using up the limit", async () => {
    const r = await submit({ ...good, message: "" });
    expect(r).toMatchObject({ status: "error", errors: { message: expect.any(String) } });
    expect(mockLimit).not.toHaveBeenCalled();
  });

  it("tells a bot it worked and saves nothing", async () => {
    await expect(submit({ ...good, website: "https://spam.example" })).resolves.toEqual({ status: "sent" });
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("stops at the rate limit, and fails closed when the limiter is down", async () => {
    mockLimit.mockResolvedValueOnce({ allowed: false });
    await expect(submit(good)).resolves.toMatchObject({ status: "error" });
    mockLimit.mockRejectedValueOnce(new Error("down"));
    await expect(submit(good)).resolves.toMatchObject({ status: "error" });
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("says it did not send, and tells staff nothing, when the save fails", async () => {
    mockSave.mockRejectedValueOnce(new Error("elemental_gallery_contacts: 42P01"));
    await expect(submit(good)).resolves.toMatchObject({ status: "error" });
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("walks the flow on a demo entry without saving, only where demo pages are allowed", async () => {
    mockDemo = true;
    await expect(submit({ ...good, entryId: "demo-1" })).resolves.toEqual({ status: "sent" });
    mockDemo = false;
    await expect(submit({ ...good, entryId: "demo-1" })).resolves.toMatchObject({ status: "error" });
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });
});
