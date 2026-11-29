import type { MetadataRoute } from "next";

import { GATE } from "@/components/shift/island/copy";

/**
 * The island as an app on the phone's home screen: its own name, icon and
 * address, apart from the site's (public/manifest.json is the whole site's,
 * named "PSeed" and opening "/"). Served at ISLAND_MANIFEST_PATH by
 * app/shift/island/manifest.webmanifest/route.ts and linked from the island
 * page's metadata. No service worker on purpose: the site's public/sw.js
 * caches everything, and a push-only worker is a later step.
 *
 * `?do=today&src=home`: a launch from the home screen opens on today's line
 * (the same deep link as the daily DM, which says `src=reminder`), and the
 * open is recorded as from home. Signed out, it opens at the door
 * (lib/shift/islandDoor), never the invitation's story, and the deep link
 * survives sign-in.
 */
export const ISLAND_MANIFEST_PATH = "/shift/island/manifest.webmanifest";
export const ISLAND_APP_NAME = "SHIFT High Island";
/** Under the icon on the home screen: short, and the name the island already uses on its own door. */
export const ISLAND_APP_SHORT_NAME = GATE.signedOut.heading;
/** The island page's own colour (its viewport themeColor): the night sky behind the gate and the world. */
export const ISLAND_THEME_COLOR = "#000006";

export const ISLAND_ICONS = {
  any192: "/shift/island/app-icon-192.png",
  any512: "/shift/island/app-icon-512.png",
  maskable512: "/shift/island/app-icon-maskable-512.png",
  apple: "/shift/island/apple-touch-icon.png",
} as const;

export function islandManifest(): MetadataRoute.Manifest {
  return {
    id: "/shift/island",
    name: ISLAND_APP_NAME,
    short_name: ISLAND_APP_SHORT_NAME,
    description: GATE.signedOut.body,
    lang: "th",
    dir: "ltr",
    start_url: "/shift/island?do=today&src=home",
    scope: "/shift/island",
    display: "standalone",
    orientation: "portrait",
    background_color: ISLAND_THEME_COLOR,
    theme_color: ISLAND_THEME_COLOR,
    categories: ["education"],
    icons: [
      { src: ISLAND_ICONS.any192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: ISLAND_ICONS.any512, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: ISLAND_ICONS.maskable512, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
