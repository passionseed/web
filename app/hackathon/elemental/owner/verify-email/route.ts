import { NextRequest, NextResponse } from "next/server";

import { completeOwnerEmailChange, loadOwnerEmailChange } from "@/lib/hackathon/elemental/owner-confirm-store";
import { readEmailChangeToken } from "@/lib/hackathon/elemental/owner-session";
import { setOwnerSessionCookie } from "@/lib/hackathon/elemental/owner-session-cookie";

/**
 * GET /hackathon/elemental/owner/verify-email?t=<email change token>
 * The link we email to a new address typed on the confirmation form. Opening
 * it proves the address is theirs: it becomes the org's login, the old one
 * stops working, and they land logged in on the owner page with ?email=changed.
 * A bad, expired, used or replaced link, or an address that is another org's
 * login by now, lands on ?email=failed, with the same words for every case.
 */
export async function GET(request: NextRequest) {
  const target = new URL("/hackathon/elemental/owner", request.url);
  const failed = () => {
    target.searchParams.set("email", "failed");
    return NextResponse.redirect(target, 303);
  };

  const id = readEmailChangeToken(request.nextUrl.searchParams.get("t"));
  if (!id) return failed();

  try {
    const change = await loadOwnerEmailChange(id);
    if (!change) return failed();
    const who = await completeOwnerEmailChange(change);
    if (!who) return failed();
    target.searchParams.set("email", "changed");
    return setOwnerSessionCookie(NextResponse.redirect(target, 303), who);
  } catch (error) {
    console.error("[elemental owner verify email] couldn't finish", error instanceof Error ? error.message : error);
    return failed();
  }
}
