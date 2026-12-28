import { cdnImage } from "../cdn";

test("a file in our bucket is served from the CDN; anything else is left alone", () => {
  expect(cdnImage("https://pseed-dev.s3.us-east-005.backblazeb2.com/images/a%20b.jpg")).toBe(
    "https://cdn.passionseed.org/images/a%20b.jpg",
  );
  expect(cdnImage("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  expect(cdnImage("/hackathon/a.webp")).toBe("/hackathon/a.webp");
});
