/** @jest-environment node */

import type { ReactElement } from "react";

import { PARENT_COOKIE, parentFormId } from "@/lib/hackathon/elemental/parent-session";

import ElementalParentPage from "./page";

jest.mock("server-only", () => ({}));

let mockCookies: { name: string; value: string }[] = [];
jest.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => mockCookies }) }));

const mockFind = jest.fn();
jest.mock("@/lib/supabase/hackathon-research", () => ({ findParentTarget: (t: string) => mockFind(t) }));

// The form itself is a client component with server actions; only its props matter here.
jest.mock("@/components/hackathon/elemental/research/ParentView", () => ({ ParentView: () => null }));

function target(nickname: string) {
  return {
    id: `m-${nickname}`,
    nickname,
    full_name: `${nickname} ทดสอบ`,
    age: 16,
    parent_email: "p@example.com",
    parent_token_expires_at: "2026-12-15T00:00:00Z",
    parent_consented_at: null,
    parent_declined_at: null,
    parent_withdrawn_at: null,
    parent_offline_consent_at: null,
    parent_research_opt_in: null,
    registrationStatus: "paid",
  };
}

describe("the parent page binds its form to the link it was opened from (security review of #451)", () => {
  it("renders each child's page with its own link's form id", async () => {
    const A = "A".repeat(43);
    const B = "B".repeat(43);
    mockFind.mockImplementation(async (t: string) => (t === A ? target("เอ") : t === B ? target("บี") : null));

    mockCookies = [{ name: PARENT_COOKIE, value: A }];
    const pageA = (await ElementalParentPage()) as ReactElement<{ who: string; formId: string }>;
    mockCookies = [{ name: PARENT_COOKIE, value: B }];
    const pageB = (await ElementalParentPage()) as ReactElement<{ who: string; formId: string }>;

    expect(pageA.props).toMatchObject({ who: "เอ", formId: parentFormId(A) });
    expect(pageB.props).toMatchObject({ who: "บี", formId: parentFormId(B) });
    expect(pageA.props.formId).not.toBe(pageB.props.formId);
    // The id is a one-way value: neither the token nor the hash the database keeps.
    expect(pageA.props.formId).not.toContain(A);
  });
});
