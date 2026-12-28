/** @jest-environment node */
import { smallCover } from "@/lib/hackathon/elemental/gallery-cover";
import { getGalleryProduct } from "@/lib/hackathon/gallery";

import { GET } from "./route";

jest.mock("@/lib/hackathon/gallery", () => ({ getGalleryProduct: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/gallery-cover", () => ({ smallCover: jest.fn() }));

const FILE = "https://pseed-dev.s3.us-east-005.backblazeb2.com/images/a.jpg";
const get = (cover: string | null | undefined) => {
  jest.mocked(getGalleryProduct).mockResolvedValue(cover === undefined ? null : ({ cover_image_url: cover } as never));
  return GET(new Request("https://x.test"), { params: Promise.resolve({ teamId: "t" }) });
};

beforeEach(() => jest.mocked(smallCover).mockReset());

test("a published product's cover comes back small", async () => {
  jest.mocked(smallCover).mockResolvedValue(Buffer.from("webp"));
  const res = await get(FILE);
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("image/webp");
  expect(smallCover).toHaveBeenCalledWith(FILE, "top");
});

test.each([undefined, null, "http://169.254.169.254/latest", "https://example.com/a.jpg"])("%s is never fetched", async (cover) => {
  expect((await get(cover)).status).toBe(404);
  expect(smallCover).not.toHaveBeenCalled();
});

test("a file that can't be shrunk falls back to the CDN", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.mocked(smallCover).mockRejectedValue(new Error("bad"));
  const res = await get(FILE);
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toBe("https://cdn.passionseed.org/images/a.jpg");
});
