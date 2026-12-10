import { handInPrefix, handInUploadKey, resolveRef, uploadProblem } from "../handin-uploads";

describe("hand-in uploads", () => {
  const prefix = handInPrefix("elemental-2026", "reg:abc");
  it("keeps each team's files in its own folder, safe for a key", () => {
    expect(prefix).toBe("hackathon/elemental/handins/elemental-2026/reg-abc/");
    expect(handInUploadKey(prefix, "video", "video/quicktime", "0123456789ab")).toBe(`${prefix}video-0123456789ab.mov`);
  });
  it("allows videos to 500 MB and images to 5 MB, of known types only", () => {
    expect(uploadProblem("video", "video/mp4", 500 * 1024 * 1024)).toBeNull();
    expect(uploadProblem("video", "video/mp4", 500 * 1024 * 1024 + 1)).toMatch(/ใหญ่เกินไป/);
    expect(uploadProblem("cover", "image/png", 5 * 1024 * 1024 + 1)).toMatch(/ใหญ่เกินไป/);
    expect(uploadProblem("screenshot", "image/gif", 10)).toMatch(/ใช้ไม่ได้/);
    expect(uploadProblem("video", "video/mp4", 0)).not.toBeNull();
  });
  it("takes a new key of the right kind in the team's folder, or a URL already saved, nothing else", () => {
    expect(resolveRef(`${prefix}cover-0123456789ab.jpg`, prefix, "cover", [])).toEqual({ kind: "new", key: `${prefix}cover-0123456789ab.jpg` });
    expect(resolveRef(`${prefix}video-0123456789ab.mp4`, prefix, "cover", [])).toBeNull();
    expect(resolveRef(`${prefix}../other/cover-0123456789ab.jpg`, prefix, "cover", [])).toBeNull();
    expect(resolveRef("https://x.example/a.jpg", prefix, "cover", [])).toBeNull();
    expect(resolveRef("https://x.example/a.jpg", prefix, "cover", ["https://x.example/a.jpg"])).toEqual({ kind: "saved", url: "https://x.example/a.jpg" });
    expect(resolveRef("", prefix, "cover", [""])).toBeNull();
  });
});
