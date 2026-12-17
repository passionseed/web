import { CERT_GALLERY_INDEX, CERTIFICATE_CONTENT_TYPE, certificateFilename, isCertificateFormat, isCertificateKind, printable } from "@/lib/hackathon/elemental/certificate";
import { isElementKey } from "@/lib/elemental/core/elements";
import { renderCertificateLandscape, renderCertificateLayers, renderCertificatePdf, renderCertificateStory, renderCertificateStoryLayers } from "@/lib/og/elemental-certificate";

export const runtime = "nodejs";

/**
 * The demo's certificate, for reviewing the design without a sign-up. Every
 * image is marked ตัวอย่าง / SAMPLE across its whole face, so it can't stand
 * in for a real one.
 */
export async function GET(request: Request, { params }: { params: Promise<{ format: string }> }) {
  const { format } = await params;
  if (!isCertificateFormat(format)) return new Response("Not found", { status: 404 });
  const q = new URL(request.url).searchParams;
  const el = q.get("element");
  const kind = q.get("kind");
  const lang = q.get("lang") === "en" ? ("en" as const) : ("th" as const);
  const content = {
    lang,
    kind: isCertificateKind(kind) ? kind : ("participation" as const),
    name: printable(q.get("name") || "ชื่อ นามสกุล", 60) || "ชื่อ นามสกุล",
    teamName: printable(q.get("team") ?? "ทีมตัวอย่าง", 48) || null,
    element: isElementKey(el) ? el : "water",
    serial: "EL26-SAMPLE",
    sample: true,
    galleryUrl: CERT_GALLERY_INDEX,
  };
  try {
    // ?layers=1 on the A4 or the story: the same certificate in layers, for the page's tilt.
    const layers = format !== "pdf" && new URL(request.url).searchParams.get("layers") === "1";
    const body = layers
      ? format === "story"
        ? await renderCertificateStoryLayers(content)
        : await renderCertificateLayers(content)
      : format === "story"
        ? await renderCertificateStory(content)
        : format === "pdf"
          ? await renderCertificatePdf(content)
          : await renderCertificateLandscape(content, 1);
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": layers ? "image/webp" : CERTIFICATE_CONTENT_TYPE[format],
        "Cache-Control": "public, max-age=300",
        "Content-Disposition": `${q.get("download") === "1" ? "attachment" : "inline"}; filename="sample-${certificateFilename(format, lang)}"`,
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (error) {
    console.error("[elemental certificate demo] render failed", error instanceof Error ? error.message : "error");
    return new Response("Could not make the certificate", { status: 500 });
  }
}
