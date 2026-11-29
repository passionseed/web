import { islandManifest } from "@/lib/shift-island/app-manifest";

/** The island's web app manifest (lib/shift-island/app-manifest.ts). Static: the same for everyone. */
export const dynamic = "force-static";

export function GET() {
  return new Response(JSON.stringify(islandManifest()), {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
