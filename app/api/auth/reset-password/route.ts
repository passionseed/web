import { NextResponse } from "next/server";

import { authErrorKind } from "@/lib/auth/authErrorKind";
import { recoveringAccount } from "@/lib/auth/recoveryProof";
import { createClient } from "@/utils/supabase/server";

const MIN_PASSWORD_LENGTH = 6;

type Refusal = "weak" | "same" | "link" | "busy" | "offline";
const STATUS: Record<Refusal, number> = { weak: 422, same: 422, link: 403, busy: 429, offline: 503 };
const refuse = (error: Refusal) => NextResponse.json({ error }, { status: STATUS[error] });

/**
 * Saves the new password, only for a session a reset link opened in the last
 * few minutes. Any other open session on a shared phone is refused here, on
 * the server, whatever the page shows.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const password = body?.password;

  const supabase = await createClient();
  if (!(await recoveringAccount(supabase))) return refuse("link");
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) return refuse("weak");

  const { data, error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "weak_password") return refuse("weak");
    if (error.code === "same_password") return refuse("same");
    const kind = authErrorKind(error);
    return refuse(kind === "refused" ? "link" : kind);
  }

  // Swap the reset session for an ordinary one, then end the old one, so the
  // link's permission is used up: the next person on this phone cannot reset
  // again. If the swap fails they stay signed in and the window runs out.
  if (data.user.email) {
    const { error: swapError } = await supabase.auth.signInWithPassword({ email: data.user.email, password });
    if (swapError) console.error("[reset-password] could not renew the session:", swapError.code ?? swapError.name);
    else await supabase.auth.signOut({ scope: "others" });
  }
  return NextResponse.json({ ok: true });
}
