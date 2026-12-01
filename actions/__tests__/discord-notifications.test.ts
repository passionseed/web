/** @jest-environment node */

import { createAdminClient } from "@/utils/supabase/admin";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { postBetaEvidence } from "@/lib/beta/discord-webhook";

import { sendBetaEvidenceToDiscord } from "../discord-notifications";

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));
jest.mock("@/lib/beta/discord-webhook", () => ({
  ...jest.requireActual("@/lib/beta/discord-webhook"),
  postBetaEvidence: jest.fn(),
}));

const SUBMISSION_ID = "11111111-2222-4333-8444-555555555555";
const FORM_ID = "form-1";

type Rows = Record<string, unknown[]>;

/** Minimal query builder: every filter is ignored, rows come from `rows[table]`. */
function fakeAdmin(rows: Rows) {
  return {
    from(table: string) {
      const data = rows[table] ?? [];
      const builder = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: async () => ({ data: data[0] ?? null, error: null }),
        then: (resolve: (value: { data: unknown[]; error: null }) => unknown) =>
          resolve({ data, error: null }),
      };
      return builder;
    },
  };
}

function image(bytes = 10, type = "image/png") {
  return new File([new Uint8Array(bytes)], "proof.png", { type });
}

function freshRows(overrides: Partial<Rows> = {}): Rows {
  return {
    ps_submissions: [
      { id: SUBMISSION_ID, form_id: FORM_ID, created_at: new Date().toISOString() },
    ],
    ps_feedback_forms: [{ id: FORM_ID }],
    ps_form_fields: [
      { id: "f-name", label: "Full name" },
      { id: "f-email", label: "Email address" },
    ],
    ps_submission_answers: [
      { field_id: "f-name", answer_text: "Saved Name" },
      { field_id: "f-email", answer_text: "saved@example.com" },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  (checkRateLimit as jest.Mock).mockResolvedValue({ allowed: true, remaining: 1 });
  (createAdminClient as jest.Mock).mockReturnValue(fakeAdmin(freshRows()));
});

describe("sendBetaEvidenceToDiscord", () => {
  it("posts the image with the name and email saved on the registration", async () => {
    await expect(sendBetaEvidenceToDiscord(image(), SUBMISSION_ID)).resolves.toEqual({ ok: true });
    expect(postBetaEvidence).toHaveBeenCalledWith(expect.any(Blob), {
      fullName: "Saved Name",
      email: "saved@example.com",
    });
    expect(checkRateLimit).toHaveBeenCalledWith(`beta-evidence:${SUBMISSION_ID}`, 2);
  });

  it("rejects a submission id that is not a uuid", async () => {
    await expect(sendBetaEvidenceToDiscord(image(), "anything")).resolves.toEqual({
      ok: false,
      error: "invalid_submission",
    });
    expect(postBetaEvidence).not.toHaveBeenCalled();
  });

  it.each([
    ["a non-image file", image(10, "text/html")],
    ["an empty file", image(0)],
    ["a file over the size cap", image(8 * 1024 * 1024 + 1)],
  ])("rejects %s", async (_label, file) => {
    await expect(sendBetaEvidenceToDiscord(file, SUBMISSION_ID)).resolves.toEqual({
      ok: false,
      error: "invalid_file",
    });
    expect(postBetaEvidence).not.toHaveBeenCalled();
  });

  it("rejects an unknown registration", async () => {
    (createAdminClient as jest.Mock).mockReturnValue(fakeAdmin(freshRows({ ps_submissions: [] })));
    await expect(sendBetaEvidenceToDiscord(image(), SUBMISSION_ID)).resolves.toEqual({
      ok: false,
      error: "invalid_submission",
    });
    expect(postBetaEvidence).not.toHaveBeenCalled();
  });

  it("rejects a registration older than 30 minutes", async () => {
    const old = new Date(Date.now() - 31 * 60 * 1000).toISOString();
    (createAdminClient as jest.Mock).mockReturnValue(
      fakeAdmin(
        freshRows({ ps_submissions: [{ id: SUBMISSION_ID, form_id: FORM_ID, created_at: old }] }),
      ),
    );
    await expect(sendBetaEvidenceToDiscord(image(), SUBMISSION_ID)).resolves.toEqual({
      ok: false,
      error: "expired",
    });
    expect(postBetaEvidence).not.toHaveBeenCalled();
  });

  it("rejects a submission to a different form", async () => {
    (createAdminClient as jest.Mock).mockReturnValue(fakeAdmin(freshRows({ ps_feedback_forms: [] })));
    await expect(sendBetaEvidenceToDiscord(image(), SUBMISSION_ID)).resolves.toEqual({
      ok: false,
      error: "invalid_submission",
    });
    expect(postBetaEvidence).not.toHaveBeenCalled();
  });

  it("stops after the per-registration limit", async () => {
    (checkRateLimit as jest.Mock).mockResolvedValue({ allowed: false, remaining: 0 });
    await expect(sendBetaEvidenceToDiscord(image(), SUBMISSION_ID)).resolves.toEqual({
      ok: false,
      error: "rate_limited",
    });
    expect(postBetaEvidence).not.toHaveBeenCalled();
  });
});
