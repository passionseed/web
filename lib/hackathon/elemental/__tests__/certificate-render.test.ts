/**
 * @jest-environment node
 */
jest.mock("server-only", () => ({}));

import { certificateGalleryUrl } from "@/lib/hackathon/elemental/certificate";
import { renderCertificateLandscape, renderCertificateLayers, renderCertificatePdf, renderCertificateStory, renderCertificateStoryLayers } from "@/lib/og/elemental-certificate";

function pngSize(buf: Buffer) {
  expect(buf.subarray(1, 4).toString()).toBe("PNG");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const CONTENT = { name: "ณัฐณิชา ตัวอย่าง", teamName: "น้ำใสไร้สารพิษ", element: "water" as const, serial: "EL26-TEST01" };

describe("Elemental certificate renders", () => {
  jest.setTimeout(60_000);

  it("draws the IG story at 1080 x 1920", async () => {
    expect(pngSize(await renderCertificateStory(CONTENT))).toEqual({ width: 1080, height: 1920 });
  });

  it("draws the landscape A4 at 150 dpi, without team or element", async () => {
    const png = await renderCertificateLandscape({ ...CONTENT, teamName: null, element: null, name: "A Very Long English Name Indeed For The Certificate" });
    expect(pngSize(png)).toEqual({ width: 1754, height: 1240 });
  });

  it("prints the gallery QR for an approved project, for every element", async () => {
    const url = certificateGalleryUrl("00000000-0000-4000-8000-000000000000");
    expect(url).toBe("https://passionseed.org/hackathon/elemental/gallery/00000000-0000-4000-8000-000000000000");
    for (const element of ["earth", "water", "air", "fire", "aether"] as const) {
      expect(pngSize(await renderCertificateLandscape({ ...CONTENT, element, galleryUrl: url }))).toEqual({ width: 1754, height: 1240 });
    }
  });

  it("stacks the tilt's layers in one WebP, for the A4 and the story", async () => {
    for (const webp of [await renderCertificateLayers(CONTENT), await renderCertificateStoryLayers(CONTENT)]) {
      expect(webp.subarray(8, 12).toString()).toBe("WEBP");
    }
  });

  it("makes a one-page PDF", async () => {
    const pdf = await renderCertificatePdf(CONTENT);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
