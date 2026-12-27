import { createHash } from "node:crypto";

import { CERTIFICATE_CONTENT_TYPE, certificateFilename, certificateGalleryUrl, certificateSerial, isCertificateFormat, type CertificateLang } from "@/lib/hackathon/elemental/certificate";
import { renderCertificateLandscape, renderCertificateLayers, renderCertificatePdf, renderCertificateStory, renderCertificateStoryLayers } from "@/lib/og/elemental-certificate";
import { loadCertificateSigner } from "@/lib/supabase/elemental-demo-day-letters";
import { loadCertificateOwner } from "@/lib/supabase/elemental-feedback";
import { createClient } from "@/utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The signed-in student's own certificate: story (9:16 PNG), print (A4 PNG
 * for the screen) or pdf (A4 at 300 dpi). Only after the feedback is in, the
 * team has handed in and, under 20, a parent said yes. `?download=1` saves it.
 */
export async function GET(request: Request, { params }: { params: Promise<{ format: string }> }) {
  const { format } = await params;
  if (!isCertificateFormat(format)) return new Response("Not found", { status: 404 });
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user || user.is_anonymous) return new Response("Sign in first", { status: 401 });
  try {
    const owner = await loadCertificateOwner(user);
    // ?lang=en: the English certificate, with the name the student typed in Latin letters.
    const lang: CertificateLang = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "th";
    const saved = owner?.state.feedback?.submittedAt ? owner.state.feedback : null;
    const name = saved ? (lang === "en" ? (saved.certificateNameEn ?? null) : saved.certificateName) : null;
    if (!owner || owner.state.gate !== "open" || !name) return new Response("Not available", { status: 403 });
    // A signer that won't load still gives the student a certificate, with the fallback name and no image.
    const signer = await loadCertificateSigner().catch(() => undefined);
    const content = {
      signer,
      lang,
      kind: owner.state.facts.kind,
      name,
      teamName: owner.state.facts.teamName,
      element: owner.state.facts.element,
      serial: certificateSerial(createHash("sha256").update(owner.registrationId).digest("hex")),
      galleryUrl: owner.galleryId ? certificateGalleryUrl(owner.galleryId) : null,
    };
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
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": layers ? "image/webp" : CERTIFICATE_CONTENT_TYPE[format],
        // Personal: never cached by a shared cache.
        "Cache-Control": "private, no-store",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${certificateFilename(format, lang)}"`,
      },
    });
  } catch (error) {
    console.error("[elemental certificate] render failed", error instanceof Error ? error.message : "error");
    return new Response("Could not make the certificate", { status: 500 });
  }
}
