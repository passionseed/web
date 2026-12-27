"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { cleanSessionUrl, cleanSpeaker, parseClipLines, SESSIONS } from "@/lib/elemental/web/sessions";
import { requireAdmin } from "@/lib/security/route-guards";
import { saveSessionLinks } from "@/lib/supabase/elemental-sessions";

const PAGE = "/admin/hackathon/elemental/sessions";

function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}

/**
 * Staff save one session's speaker and links. Admin checked on the server.
 * An empty field keeps the seed's value; a link that is not https YouTube or
 * Google Drive is refused. The clip box replaces the seed's clips when it
 * has any line, and "-" alone clears them.
 */
export async function saveSessionAction(form: FormData): Promise<void> {
  const guard = await requireAdmin();
  const staffUserId = guard.ok ? guard.value.userId : null;
  if (!staffUserId) redirect("/me");
  const sessionId = text(form, "session_id");
  if (!SESSIONS.some((s) => s.id === sessionId)) redirect(`${PAGE}?error=session`);

  const fullRaw = text(form, "full_url").trim();
  const shortsRaw = text(form, "shorts_url").trim();
  const fullUrl = fullRaw ? cleanSessionUrl(fullRaw) : null;
  const shortsUrl = shortsRaw ? cleanSessionUrl(shortsRaw) : null;
  if ((fullRaw && !fullUrl) || (shortsRaw && !shortsUrl)) redirect(`${PAGE}?error=link&session=${sessionId}`);

  const clipsRaw = text(form, "clips").trim();
  let clips = null;
  if (clipsRaw === "-") clips = [];
  else if (clipsRaw) {
    const parsed = parseClipLines(clipsRaw);
    if (parsed.refused > 0) redirect(`${PAGE}?error=clip&session=${sessionId}`);
    clips = parsed.clips;
  }

  try {
    await saveSessionLinks({
      sessionId,
      speaker: cleanSpeaker(text(form, "speaker")),
      fullUrl,
      shortsUrl,
      clips,
      staffUserId,
    });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? "error";
    console.error(`[admin/sessions] save failed (${code})`);
    redirect(`${PAGE}?error=save&session=${sessionId}`);
  }
  revalidatePath(PAGE);
  revalidatePath("/hackathon/island/learn");
  redirect(`${PAGE}?saved=${sessionId}`);
}
