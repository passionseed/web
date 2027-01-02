import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { withNext } from "@/lib/auth/loginPath";
import { recoveringAccount, RESET_NEXT_COOKIE } from "@/lib/auth/recoveryProof";
import { createClient } from "@/utils/supabase/server";

/**
 * A password reset link lands on /reset-password with a one-time code, and
 * proxy.ts sends it here, where the server can save the session it opens. The code
 * needs the cookie left when the link was asked for, so a link that is used,
 * expired, or opened in another browser comes back as "expired".
 */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  const next = (await cookies()).get(RESET_NEXT_COOKIE)?.value;

  const supabase = await createClient();
  const opened =
    code !== null &&
    (await supabase.auth.exchangeCodeForSession(code)).error === null &&
    (await recoveringAccount(supabase)) !== null;

  redirect(withNext("/reset-password", next, opened ? {} : { link: "expired" }));
}
