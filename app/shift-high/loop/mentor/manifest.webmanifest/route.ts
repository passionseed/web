import type { MetadataRoute } from "next";

import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

/** The gate reads the server's environment, so it must be asked on every request, not at build time. */
export const dynamic = "force-dynamic";

const NIGHT = "#01062b";
const MANIFEST: MetadataRoute.Manifest = {
  id: LOOP_ROUTES.queue,
  name: "พี่ SHIFT High",
  short_name: "พี่ SHIFT High",
  lang: "th",
  start_url: LOOP_ROUTES.queue,
  // The whole loop, so a team's product and page open inside the app too.
  scope: LOOP_ROUTES.team,
  display: "standalone",
  background_color: NIGHT,
  theme_color: NIGHT,
  icons: [
    { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
    { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
  ],
};

export function GET() {
  if (!demoPagesAllowed()) return new Response(null, { status: 404 });
  return Response.json(MANIFEST, { headers: { "Content-Type": "application/manifest+json; charset=utf-8" } });
}
