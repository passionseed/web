import { handInPrefix, handInUploadKey, resolveRef, uploadAccept, uploadContentType, uploadProblem } from "../handin-uploads";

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

  it("takes the type from the file ending when the browser gives none or an unknown one", () => {
    // Windows PCs without a .mov entry report "" for an iPhone clip.
    expect(uploadContentType("video", { type: "", name: "แต้มสู้ฝุ่น.MOV" })).toBe("video/quicktime");
    expect(uploadContentType("video", { type: "application/octet-stream", name: "clip.mp4" })).toBe("video/mp4");
    expect(uploadContentType("video", { type: "video/x-m4v", name: "clip.m4v" })).toBe("video/mp4");
    expect(uploadContentType("cover", { type: "", name: "cover.JPEG" })).toBe("image/jpeg");
    // The browser's own answer wins when it is an allowed type.
    expect(uploadContentType("video", { type: "video/webm", name: "clip.mov" })).toBe("video/webm");
  });

  it("still refuses files that are not an allowed kind", () => {
    const type = uploadContentType("video", { type: "", name: "virus.exe" });
    expect(uploadProblem("video", type, 10)).toMatch(/ใช้ไม่ได้/);
    // An image ending doesn't pass as a video, nor a video ending as an image.
    expect(uploadProblem("video", uploadContentType("video", { type: "", name: "a.png" }), 10)).toMatch(/ใช้ไม่ได้/);
    expect(uploadProblem("cover", uploadContentType("cover", { type: "", name: "a.mov" }), 10)).toMatch(/ใช้ไม่ได้/);
    expect(uploadProblem("video", uploadContentType("video", { type: "", name: "noending" }), 10)).toMatch(/ใช้ไม่ได้/);
  });

  it("lists types and endings for the file picker", () => {
    expect(uploadAccept("video").split(",")).toEqual(expect.arrayContaining(["video/quicktime", ".mov", ".mp4", ".webm", ".m4v"]));
    expect(uploadAccept("cover").split(",")).toEqual(expect.arrayContaining(["image/jpeg", ".jpg", ".jpeg", ".png", ".webp"]));
    expect(uploadAccept("cover")).not.toMatch(/mov|mp4/);
  });
});
