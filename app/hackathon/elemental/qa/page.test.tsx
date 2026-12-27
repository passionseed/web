/** @jest-environment node */

import { Children, isValidElement, type ReactElement, type ReactNode } from "react";

import OwnerLinkRoute from "./page";

const mockRead = jest.fn();
jest.mock("@/lib/hackathon/elemental/owner-qa-link", () => ({
  readQaLink: (...args: unknown[]) => mockRead(...args),
  rolesCode: (roles: string[]) => roles.map((r) => r[0]).join(""),
}));

const mockPage = jest.fn();
jest.mock("@/lib/hackathon/elemental/owner-qa-link-state", () => ({ loadLinkPage: (link: unknown) => mockPage(link) }));

function mockOwnerLinkPage(props: { children?: ReactNode }) {
  return <>{props.children}</>;
}
function mockOwnerEvidenceSection(props: { element: string; preview: boolean }) {
  return <>{props.element}</>;
}
jest.mock("@/components/hackathon/elemental/owner-kit/OwnerLinkPage", () => ({ OwnerLinkPage: mockOwnerLinkPage }));
jest.mock("@/components/hackathon/elemental/team-evidence/OwnerEvidenceSection", () => ({ OwnerEvidenceSection: mockOwnerEvidenceSection }));

/** The evidence section the page hands the org's page, or null. */
async function evidenceFor(roles: string[], element: string | null, pageRoles: string[] = roles) {
  mockRead.mockReturnValue({ org: "acme", element, name: null, roles, signature: "sig" });
  mockPage.mockResolvedValue({ name: "Acme", element, roles: pageRoles, preview: false, qa: null, judge: null, meetUrl: null });
  const shell = (await OwnerLinkRoute({ searchParams: Promise.resolve({ o: "acme", s: "sig" }) })) as ReactElement<{ children: ReactNode }>;
  const page = Children.toArray(shell.props.children).find((c) => isValidElement(c) && c.type === mockOwnerLinkPage) as ReactElement<{
    children?: ReactNode;
  }>;
  const section = Children.toArray(page.props.children).find((c) => isValidElement(c) && c.type === mockOwnerEvidenceSection);
  return (section as ReactElement<{ element: string; preview: boolean }> | undefined)?.props ?? null;
}

describe("the org's signed page shows its element's teams to owners and judges only", () => {
  it("shows a problem owner or a judge the teams on their element", async () => {
    await expect(evidenceFor(["owner"], "water")).resolves.toEqual({ element: "water", preview: false });
    await expect(evidenceFor(["qa", "judge"], "fire")).resolves.toEqual({ element: "fire", preview: false });
  });

  it("shows no teams to a Q&A-only or Demo Day-only org, or one with no element", async () => {
    await expect(evidenceFor(["qa"], "water")).resolves.toBeNull();
    await expect(evidenceFor(["demo"], "water")).resolves.toBeNull();
    await expect(evidenceFor(["owner"], null)).resolves.toBeNull();
  });

  it("goes by the signed roles only, not the ones the org's own confirmation adds", async () => {
    await expect(evidenceFor(["qa"], "water", ["owner", "qa", "judge"])).resolves.toBeNull();
  });

  it("loads nothing for a link that doesn't check out", async () => {
    mockRead.mockReturnValue(null);
    mockPage.mockClear();
    await OwnerLinkRoute({ searchParams: Promise.resolve({ o: "acme", s: "bad" }) });
    expect(mockPage).not.toHaveBeenCalled();
  });
});
