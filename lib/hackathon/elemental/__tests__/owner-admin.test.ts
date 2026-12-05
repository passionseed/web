jest.mock("@/lib/backblaze", () => ({ b2: {} }));
jest.mock("@/lib/hackathon/mentor-db", () => ({ getMentorSummaries: jest.fn() }));

import { groupOwnerFolders } from "../owner-admin";

const at = (iso: string) => new Date(iso);

describe("groupOwnerFolders", () => {
  it("counts uploads and clips per org and finds the newest confirmation and the extra files", () => {
    const folders = groupOwnerFolders([
      { key: "elemental-owners/_emails/abc.json", lastModified: at("2026-11-30T01:00:00Z") },
      { key: "elemental-owners/_pending/abc.json", lastModified: at("2026-11-30T01:00:00Z") },
      { key: "elemental-owners/_mentors/0b2f.json", lastModified: at("2026-11-30T01:00:00Z") },
      { key: "elemental-owners/breathe-bkk/2026-11-29/1764400000000_ab12cd_clip.mov", lastModified: at("2026-11-29T05:00:00Z") },
      { key: "elemental-owners/breathe-bkk/2026-11-29/1764400000001_ab12ce_place.jpg", lastModified: at("2026-11-29T05:01:00Z") },
      { key: "elemental-owners/breathe-bkk/_confirm/1764400000000_aa.json", lastModified: at("2026-11-29T06:00:00Z") },
      { key: "elemental-owners/breathe-bkk/_confirm/1764500000000_bb.json", lastModified: at("2026-11-30T06:00:00Z") },
      { key: "elemental-owners/river-k3f9q/_org.json", lastModified: at("2026-11-30T07:00:00Z") },
      { key: "elemental-owners/river-k3f9q/_mentor.json", lastModified: at("2026-11-30T07:01:00Z") },
      { key: "elemental-owners/river-k3f9q/_qa.json", lastModified: at("2026-11-30T07:00:30Z") },
      { key: "elemental-owners/_qa-staff/Zm9vYmFy.json", lastModified: at("2026-11-30T08:00:00Z") },
      { key: "elemental-owners/river-k3f9q/_digest/2026-12-08.json", lastModified: at("2026-12-08T02:00:00Z") },
      { key: "elemental-owners/river-k3f9q/_digest/2026-12-06.json", lastModified: at("2026-12-06T02:00:00Z") },
    ]);
    expect(folders).toEqual([
      {
        org: "breathe-bkk",
        uploads: 2,
        videos: 1,
        newestConfirmKey: "elemental-owners/breathe-bkk/_confirm/1764500000000_bb.json",
        hasMeta: false,
        hasApproval: false,
        hasMentorLink: false,
        hasQa: false,
        hasPrefill: false,
        lastActivity: "2026-11-30T06:00:00.000Z",
        digestDays: [],
      },
      {
        org: "river-k3f9q",
        uploads: 0,
        videos: 0,
        newestConfirmKey: null,
        hasMeta: true,
        hasApproval: false,
        hasMentorLink: true,
        hasQa: true,
        hasPrefill: false,
        // Our digests are listed, and never count as the owner's activity.
        lastActivity: "2026-11-30T07:01:00.000Z",
        digestDays: ["2026-12-06", "2026-12-08"],
      },
    ]);
  });

  it("sees staff approval of a self-registered org, and never counts it as an upload", () => {
    const [folder] = groupOwnerFolders([
      { key: "elemental-owners/river-k3f9q/_org.json", lastModified: at("2026-11-30T07:00:00Z") },
      { key: "elemental-owners/river-k3f9q/_approved.json", lastModified: at("2026-12-01T07:00:00Z") },
    ]);
    expect(folder).toMatchObject({ org: "river-k3f9q", hasMeta: true, hasApproval: true, uploads: 0 });
  });

  it("sees a staff prefill, and never counts it as an upload or as the owner's activity", () => {
    const folders = groupOwnerFolders([
      { key: "elemental-owners/breathe-bkk/2026-11-29/1764400000000_ab12cd_clip.mov", lastModified: at("2026-11-29T05:00:00Z") },
      { key: "elemental-owners/breathe-bkk/_prefill/1764600000000_9f8e7d.json", lastModified: at("2026-12-01T12:00:00Z") },
      // Invited, link sent, nothing from the owner yet: only our prefill.
      { key: "elemental-owners/living-river/_prefill/1764600000001_1a2b3c.json", lastModified: at("2026-12-01T12:00:01Z") },
    ]);
    expect(folders).toEqual([
      expect.objectContaining({ org: "breathe-bkk", hasPrefill: true, uploads: 1, videos: 1, lastActivity: "2026-11-29T05:00:00.000Z" }),
      expect.objectContaining({ org: "living-river", hasPrefill: true, uploads: 0, videos: 0, newestConfirmKey: null, lastActivity: null }),
    ]);
  });
});
