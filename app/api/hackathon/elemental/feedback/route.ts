import { NextRequest, NextResponse } from "next/server";

import { saveFeedbackSchema } from "@/lib/hackathon/elemental/feedback";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { loadCertificateOwner, renameCertificate, renameCertificateEn, saveFeedbackDraft, submitFeedback } from "@/lib/supabase/elemental-feedback";
import { createClient } from "@/utils/supabase/server";

/**
 * The Elemental feedback form (HAC-128): a draft as the student goes, the
 * submit with the certificate's name, and later a change of that name. The
 * sign-up is the signed-in account's own, found like the home finds it.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const parsed = saveFeedbackSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });

    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    if (!user || user.is_anonymous) return NextResponse.json({ error: "signed_out" }, { status: 401 });
    const owner = await loadCertificateOwner(user);
    if (!owner) return NextResponse.json({ error: "no_seat" }, { status: 404 });

    const input = parsed.data;
    if (input.action === "draft") {
      const feedback = await saveFeedbackDraft(owner, input.step, input.answers);
      return NextResponse.json({ ok: true, feedback });
    }
    if (input.action === "submit") {
      const feedback = await submitFeedback(owner, input.answers, input.certificateName);
      return NextResponse.json({ ok: true, feedback, gate: owner.state.gate });
    }
    if (!owner.state.feedback?.submittedAt) return NextResponse.json({ error: "not_submitted" }, { status: 409 });
    const feedback = input.action === "rename_en" ? await renameCertificateEn(owner, input.certificateNameEn) : await renameCertificate(owner, input.certificateName);
    return NextResponse.json({ ok: true, feedback });
  } catch (error) {
    return safeServerError("feedback_failed", error);
  }
}
