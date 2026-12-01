/** @jest-environment node */

import type { ReactElement } from "react";

import type { OwnerKitProgressData } from "@/components/hackathon/elemental/owner-kit/OwnerKit";

import OwnerKitPage from "./page";

const mockVerify = jest.fn();
jest.mock("@/lib/hackathon/elemental/owner-link", () => ({
  parseOwnerElement: (v: string | undefined) => (v === "water" ? "water" : null),
  verifyOwnerLink: (...args: unknown[]) => mockVerify(...args),
}));

const mockConfirm = jest.fn();
const mockUploads = jest.fn();
jest.mock("@/lib/hackathon/elemental/owner-confirm-store", () => ({
  loadOwnerConfirm: (org: string) => mockConfirm(org),
  loadOwnerUploads: (org: string) => mockUploads(org),
}));

const mockMentor = jest.fn();
jest.mock("@/lib/hackathon/elemental/owner-mentor-store", () => ({ loadOwnerMentorView: (org: string) => mockMentor(org) }));

const mockAllowed = jest.fn();
jest.mock("@/lib/hackathon/elemental/owner-register-store", () => ({ ownerUploadsAllowed: (org: string) => mockAllowed(org) }));

// Only the props the page hands the kit matter here.
jest.mock("@/components/hackathon/elemental/owner-kit/OwnerKit", () => ({ OwnerKit: () => null }));

type KitProps = { upload: { org: string } | null; linkBroken?: boolean; confirmed?: unknown; progress?: OwnerKitProgressData | null };

const open = async (params: Record<string, string>) => (await OwnerKitPage({ searchParams: Promise.resolve(params) })) as ReactElement<KitProps>;

beforeEach(() => {
  mockConfirm.mockResolvedValue(null);
  mockUploads.mockResolvedValue([]);
  mockMentor.mockResolvedValue({ mentorId: null, approved: false, cells: [], bookings: [] });
  mockAllowed.mockResolvedValue(true);
});

describe("the owner kit page loads what's done and left, for signed links only", () => {
  it("loads nothing for the public guide or a broken link", async () => {
    mockVerify.mockReturnValue(false);
    expect((await open({})).props).toMatchObject({ upload: null, linkBroken: false });
    expect((await open({ o: "org", s: "bad" })).props).toMatchObject({ upload: null, linkBroken: true });
    expect(mockConfirm).not.toHaveBeenCalled();
    expect(mockUploads).not.toHaveBeenCalled();
    expect(mockMentor).not.toHaveBeenCalled();
  });

  it("counts clips, waiting bookings and approval for a signed link", async () => {
    mockVerify.mockReturnValue(true);
    mockUploads.mockResolvedValue([{ key: "a/1_x_talk.mov" }, { key: "a/2_y_place.jpg" }, { key: "a/3_z_notes.txt" }]);
    mockMentor.mockResolvedValue({
      mentorId: "m1",
      approved: false,
      cells: ["2026-12-06T10"],
      bookings: [{ status: "pending" }, { status: "confirmed" }],
    });
    const page = await open({ o: "org", el: "water", s: "sig" });
    expect(page.props.upload).toEqual({ org: "org", signature: "sig" });
    expect(page.props.progress).toEqual({ clips: 1, uploadsOpen: true, mentor: { cells: ["2026-12-06T10"], waiting: 1, awaitingApproval: true } });
  });

  it("shows the uploader when the bucket can't say whether uploads are open", async () => {
    mockVerify.mockReturnValue(true);
    mockAllowed.mockRejectedValue(new Error("bucket down"));
    expect((await open({ o: "org", s: "sig" })).props.progress?.uploadsOpen).toBe(true);
  });
});
