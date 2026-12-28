const load = () => require("../static-file") as typeof import("../static-file");

const before = process.env.NEXT_PUBLIC_STATIC_HOST;
beforeEach(() => jest.resetModules());
afterAll(() => {
  if (before === undefined) delete process.env.NEXT_PUBLIC_STATIC_HOST;
  else process.env.NEXT_PUBLIC_STATIC_HOST = before;
});

it("keeps the site's own address when no static host is set (staging, previews, local)", () => {
  delete process.env.NEXT_PUBLIC_STATIC_HOST;
  expect(load().staticFile("/home/winners/a.webp")).toBe("/home/winners/a.webp");
});

it("points at Cloudflare in a production release", () => {
  process.env.NEXT_PUBLIC_STATIC_HOST = "https://static.passionseed.org";
  expect(load().staticFile("/home/winners/a.webp")).toBe("https://static.passionseed.org/home/winners/a.webp");
});
