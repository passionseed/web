import { NextRequest, NextResponse } from "next/server";

import { ownerAdminUrl } from "@/lib/hackathon/elemental/owner-admin-link";
import { ensureOwnerMentor } from "@/lib/hackathon/elemental/owner-mentor-store";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { ownerRegisteredMessage } from "@/lib/hackathon/elemental/owner-register";
import { completeRegistration, loadPendingRegistration } from "@/lib/hackathon/elemental/owner-register-store";
import { readRegisterToken } from "@/lib/hackathon/elemental/owner-session";
import { setOwnerSessionCookie } from "@/lib/hackathon/elemental/owner-session-cookie";

/**
 * GET /hackathon/elemental/owner/register?t=<registration token>
 * The link in the registration email. Opening it proves the email is theirs:
 * it creates the org (once), pings the team, logs them in and lands on their
 * owner page. A bad or expired link lands on the page with ?expired=1.
 */
export async function GET(request: NextRequest) {
  const target = new URL("/hackathon/elemental/owner", request.url);
  const expired = () => {
    target.searchParams.set("expired", "1");
    return NextResponse.redirect(target, 303);
  };

  const id = readRegisterToken(request.nextUrl.searchParams.get("t"));
  if (!id) return expired();

  try {
    const pending = await loadPendingRegistration(id);
    if (!pending) return expired();
    const done = await completeRegistration(pending);

    if (done.created) {
      const { record, meta, who } = done;
      if (record.roles.mentor) {
        // Best effort: the owner page makes the profile on their first saved times anyway.
        // Opening this link proved the email, so a 1st-edition mentor profile with it is theirs to reuse.
        await ensureOwnerMentor(who.org, record, { selfRegistered: true, emailVerified: true }).catch((error) =>
          console.error("[elemental owner register] mentor profile failed", error instanceof Error ? error.message : error)
        );
      }
      await pingOwnerChannel(
        ownerRegisteredMessage({ org: who.org, orgName: meta.name, element: meta.element, confirm: record, adminUrl: ownerAdminUrl() })
      );
      target.searchParams.set("welcome", "1");
    }
    return setOwnerSessionCookie(NextResponse.redirect(target, 303), done.who);
  } catch (error) {
    console.error("[elemental owner register] couldn't finish", error instanceof Error ? error.message : error);
    target.searchParams.set("failed", "1");
    return NextResponse.redirect(target, 303);
  }
}
