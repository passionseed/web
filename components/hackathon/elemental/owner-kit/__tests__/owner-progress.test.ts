import type { OwnerRoles } from "@/lib/hackathon/elemental/owner-confirm";

import { clipAsked, countClips, mentorStatusLine, ownerHomeOpenItem, ownerKitGuideOpen, ownerKitOpenFold, rolesLine } from "../owner-progress";

const roles = (patch: Partial<OwnerRoles> = {}): OwnerRoles => ({ clip: true, judge: false, demoDay: false, mentor: false, ...patch });

describe("ownerKitOpenFold: the one owner-kit section open on arrival", () => {
  const signed = { signed: true, linkBroken: false, clips: 0, uploadsOpen: true };

  it("opens nothing on the public guide", () => {
    expect(ownerKitOpenFold({ signed: false, linkBroken: false, roles: null, clips: 0, uploadsOpen: true })).toBeNull();
  });

  it("opens the upload fallback on a broken link", () => {
    expect(ownerKitOpenFold({ signed: false, linkBroken: true, roles: null, clips: 0, uploadsOpen: true })).toBe("upload");
  });

  it("opens the confirm form on a signed link that isn't confirmed, even with clips sent", () => {
    expect(ownerKitOpenFold({ ...signed, roles: null })).toBe("confirm");
    expect(ownerKitOpenFold({ ...signed, roles: null, clips: 2 })).toBe("confirm");
  });

  it("opens the upload once confirmed with the clip still to send", () => {
    expect(ownerKitOpenFold({ ...signed, roles: roles() })).toBe("upload");
  });

  it("opens nothing once the clip is in, or when they didn't pick the clip", () => {
    expect(ownerKitOpenFold({ ...signed, roles: roles(), clips: 1 })).toBeNull();
    expect(ownerKitOpenFold({ ...signed, roles: roles({ clip: false, mentor: true }) })).toBeNull();
  });

  it("keeps the upload closed while staff haven't approved a self-registered org", () => {
    expect(ownerKitOpenFold({ ...signed, roles: roles(), uploadsOpen: false })).toBeNull();
  });
});

describe("ownerKitGuideOpen: the filming guide open until the clip is in", () => {
  it("opens on a signed link before they confirm, since the clip starts ticked", () => {
    expect(ownerKitGuideOpen({ signed: true, roles: null, clips: 0 })).toBe(true);
  });

  it("opens once confirmed with the clip and nothing sent", () => {
    expect(ownerKitGuideOpen({ signed: true, roles: roles(), clips: 0 })).toBe(true);
  });

  it("stays closed once a clip is in, when they didn't pick the clip, or on the public guide", () => {
    expect(ownerKitGuideOpen({ signed: true, roles: roles(), clips: 1 })).toBe(false);
    expect(ownerKitGuideOpen({ signed: true, roles: null, clips: 1 })).toBe(false);
    expect(ownerKitGuideOpen({ signed: true, roles: roles({ clip: false, mentor: true }), clips: 0 })).toBe(false);
    expect(ownerKitGuideOpen({ signed: false, roles: null, clips: 0 })).toBe(false);
  });
});

describe("ownerHomeOpenItem: the one owner-home item open on arrival", () => {
  const base = { clips: 0, uploadsOpen: true, mentorCells: 0, mentorWaiting: 0 };

  it("opens their choices until they confirm", () => {
    expect(ownerHomeOpenItem({ ...base, roles: null })).toBe("choices");
  });

  it("opens the clip when it's on their list and not sent", () => {
    expect(ownerHomeOpenItem({ ...base, roles: roles({ mentor: true }) })).toBe("clip");
  });

  it("opens mentor hours first when student bookings are waiting", () => {
    expect(ownerHomeOpenItem({ ...base, roles: roles({ mentor: true }), mentorCells: 3, mentorWaiting: 1 })).toBe("mentor");
  });

  it("opens mentor hours when none are picked and the clip is done or not asked", () => {
    expect(ownerHomeOpenItem({ ...base, roles: roles({ mentor: true }), clips: 1 })).toBe("mentor");
    expect(ownerHomeOpenItem({ ...base, roles: roles({ clip: false, mentor: true }) })).toBe("mentor");
  });

  it("opens nothing when nothing is left, or the upload waits for approval", () => {
    expect(ownerHomeOpenItem({ ...base, roles: roles({ mentor: true }), clips: 1, mentorCells: 2 })).toBeNull();
    expect(ownerHomeOpenItem({ ...base, roles: roles(), uploadsOpen: false })).toBeNull();
  });
});

describe("progress lines", () => {
  it("counts only video files as clips", () => {
    expect(countClips(["a/1_x_talk.MOV", "a/2_y_place.jpg", "a/3_z_notes.txt", "a/4_w_b.mp4"])).toBe(2);
  });

  it("asks for the clip until they untick it", () => {
    expect(clipAsked(null)).toBe(true);
    expect(clipAsked(roles({ clip: false }))).toBe(false);
  });

  it("puts the chosen roles in one line from the existing words", () => {
    expect(rolesLine(roles({ judge: true, demoDay: true, mentor: true }))).toBe("คลิปเล่าโจทย์ · ร่วมตัดสิน และมา Demo Day · Mentor ให้ทีมน้อง ๆ");
    expect(rolesLine(roles({ clip: false }))).toBe("ยังไม่ได้เลือก");
  });

  it("says mentor hours, waiting bookings and approval in one line", () => {
    expect(mentorStatusLine({ cells: [], waiting: 0, awaitingApproval: true })).toBe("ยังไม่ได้เลือกเวลา");
    expect(mentorStatusLine({ cells: ["2026-12-06T10", "2026-12-07T10"], waiting: 1, awaitingApproval: true })).toBe(
      "เลือกแล้ว 2 ชั่วโมง ใน 2 วัน · มีนัดรอคุณรับ 1 นัด · รอทีมงานยืนยัน"
    );
  });
});
