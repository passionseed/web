import { countByElement, filterByElement, galleryOrder, videoEmbed } from "../gallery";
import { DEMO_GALLERY } from "../gallery-demo";

describe("elemental gallery", () => {
  it("plays an uploaded clip itself, YouTube and Drive in their players, anything else as a link", () => {
    expect(videoEmbed("https://bucket.s3.us-east-005.backblazeb2.com/x/video-1.mp4")).toEqual({
      kind: "file",
      src: "https://bucket.s3.us-east-005.backblazeb2.com/x/video-1.mp4",
    });
    expect(videoEmbed("https://youtu.be/SobJOK_ygAU")).toEqual({ kind: "youtube", src: "https://www.youtube-nocookie.com/embed/SobJOK_ygAU" });
    expect(videoEmbed("https://www.youtube.com/watch?v=mwMgsxOy71I")).toEqual({ kind: "youtube", src: "https://www.youtube-nocookie.com/embed/mwMgsxOy71I" });
    expect(videoEmbed("https://youtube.com/shorts/abcdefghijk")?.kind).toBe("youtube");
    expect(videoEmbed("https://drive.google.com/file/d/1mPVCpE7FbgyKWbONExPZjioXs5WS1ArD/view?usp=drivesdk")).toEqual({
      kind: "drive",
      src: "https://drive.google.com/file/d/1mPVCpE7FbgyKWbONExPZjioXs5WS1ArD/preview",
    });
    expect(videoEmbed("https://www.tiktok.com/@x/video/1")?.kind).toBe("link");
    expect(videoEmbed("javascript:alert(1)")).toBeNull();
    expect(videoEmbed("not a url")).toBeNull();
  });
  it("filters and counts by element", () => {
    expect(filterByElement(DEMO_GALLERY, "all")).toHaveLength(DEMO_GALLERY.length);
    expect(filterByElement(DEMO_GALLERY, "fire").map((e) => e.id)).toEqual(["demo-1"]);
    expect(countByElement(DEMO_GALLERY)).toEqual({ water: 0, earth: 1, air: 1, fire: 1, aether: 1 });
  });

  it("opens on the winners in prize order, then projects with a picture, then the rest", () => {
    const entry = (id: string, cover = false) => ({ id, coverImageUrl: cover ? "https://x/y.png" : null });
    const entries = [entry("plain"), entry("pic", true), entry("second", true), entry("plain2"), entry("first"), entry("pic2", true)];
    expect(galleryOrder(entries, ["first", "second"]).map((e) => e.id)).toEqual(["first", "second", "pic", "pic2", "plain", "plain2"]);
  });
});
