/** @jest-environment node */

import { existsSync } from "node:fs";
import { join } from "node:path";

import { GET } from "@/app/shift/island/manifest.webmanifest/route";
import { ISLAND_ICONS, islandManifest } from "@/lib/shift-island/app-manifest";

describe("the island's home-screen manifest", () => {
  it("is the island's own app: its name, its address and its scope, standalone", () => {
    const manifest = islandManifest();
    expect(manifest.name).toBe("SHIFT High Island");
    expect(manifest.short_name).toBe("เกาะ SHIFT");
    expect(manifest.start_url).toBe("/shift/island?do=today&src=home");
    expect(manifest.scope).toBe("/shift/island");
    // The start address must sit inside the scope, or browsers ignore the manifest.
    expect(manifest.start_url!.startsWith(manifest.scope!)).toBe(true);
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#000006");
  });

  it("uses PNG icons that exist, with a maskable one for Android", () => {
    const icons = islandManifest().icons ?? [];
    expect(icons.map((icon) => icon.type)).toEqual(["image/png", "image/png", "image/png"]);
    expect(icons.some((icon) => icon.purpose === "maskable" && icon.sizes === "512x512")).toBe(true);
    expect(icons.some((icon) => icon.purpose === "any" && icon.sizes === "192x192")).toBe(true);
    for (const src of Object.values(ISLAND_ICONS)) expect(existsSync(join(process.cwd(), "public", src))).toBe(true);
  });

  it("is served as a web app manifest", async () => {
    const response = GET();
    expect(response.headers.get("Content-Type")).toContain("application/manifest+json");
    expect(await response.json()).toEqual(islandManifest());
  });
});
