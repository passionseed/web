import { NextResponse, after } from "next/server";

import { acceptingApplications } from "@/components/request-for-winners/facts";
import { rfwApplicationSchema, toRfwErrors } from "@/lib/rfw/application";
import { notifyRfwApplication } from "@/lib/rfw/notify";
import { RfwNotSetUpError, saveRfwApplication } from "@/lib/rfw/store";
import { safeServerError } from "@/lib/security/route-guards";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Public Request for Winners applications from /rfw. No login: winners open
 * it from posts in the Instagram and LINE in-app browsers. The reply is the
 * same for a new and a repeated email, so the form can't reveal who applied.
 */
export async function POST(request: Request) {
  if (!acceptingApplications()) {
    return NextResponse.json({ error: "Applications are closed" }, { status: 410 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = rfwApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid application", fields: toRfwErrors(parsed.error) }, { status: 422 });
  }

  const app = parsed.data;
  if (app.website) return NextResponse.json({ ok: true });

  try {
    const { existed } = await saveRfwApplication(createAdminClient(), app);
    after(() => notifyRfwApplication(app, existed));
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof RfwNotSetUpError) {
      console.error("[rfw] rfw_applications is missing: run the migration");
      return NextResponse.json({ error: "Not set up" }, { status: 503 });
    }
    return safeServerError("Failed to save Request for Winners application", error);
  }
}
