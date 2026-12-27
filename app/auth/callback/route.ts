import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { trackAppRegister, assignUserToCohort } from "@/lib/supabase/funnel-tracking";
import {
  isProfileComplete,
  PROFILE_COMPLETION_SELECT,
} from "@/lib/profile-completion";
import { completeShiftJoin } from "@/lib/shift/join";
import { isShiftPath, shiftJoinPath, tokenFromShiftJoinPath } from "@/lib/shift/joinLink";
import { shiftDiscordAuthError } from "@/lib/shift/discordAuth";
import { SHIFT_HIGH_DISCORD_PAGE, isShiftHighDiscordPage, shiftHighDiscordOutcome } from "@/lib/shift-high/discordLink";
import { safeRedirectPath } from "@/lib/security/redirects";
import { createClient } from "@/utils/supabase/server";
import { completeElementalDiscordFromAccount, completeElementalDiscordLink } from "@/lib/hackathon/elemental/discordJoin";
import {
  DISCORD_LINK_STATE_COOKIE,
  discordLinkStateCookieOptions,
} from "@/lib/hackathon/elemental/discord-link-state";
import {
  ELEMENTAL_DISCORD_PAGE,
  elementalLinkReturnPath,
  isElementalDiscordPage,
  isHackathonPath,
  tokenFromElementalJoinPath,
} from "@/lib/hackathon/elemental/discordLink";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { hasHackathonRegistration } from "@/lib/hackathon/elemental/onboardExempt";

type PendingCookie = {
  name: string;
  value: string;
  options: CookieOptions;
};

/**
 * Prefer the browser Host header. `next dev -H 0.0.0.0` makes `request.url`
 * report origin `http://0.0.0.0:3000`, which breaks cookies + OAuth allowlists.
 */
function resolveAppOrigin(request: Request): string {
  const url = new URL(request.url);
  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protoHeader = request.headers.get("x-forwarded-proto");
  const protocol = protoHeader ?? url.protocol.replace(":", "") ?? "http";

  const host = hostHeader?.split(",")[0]?.trim() || url.host;
  if (host.startsWith("0.0.0.0") || host.startsWith("[::]")) {
    return `${protocol}://localhost:${url.port || "3000"}`;
  }

  return `${protocol}://${host}`;
}

/** Supabase's 422 when the Discord is already on this same account ("…to another user" otherwise). */
function isAlreadyLinkedToSelf(params: URLSearchParams): boolean {
  return /^identity is already linked\.?$/i.test((params.get("error_description") ?? "").trim());
}

function redirectWithCookies(url: URL, pendingCookies: PendingCookie[]) {
  const response = NextResponse.redirect(url);
  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  return response;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveAppOrigin(request);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), "/me");

  if (code) {
    const cookieStore = await cookies();
    // `cookies().set()` alone often does NOT attach Set-Cookie to a separately
    // constructed NextResponse.redirect(). Collect and write onto the redirect.
    const pendingCookies: PendingCookie[] = [];

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: PendingCookie[]) {
            cookiesToSet.forEach(({ name, value, options }) => {
              pendingCookies.push({ name, value, options });
              try {
                cookieStore.set(name, value, options);
              } catch {
                // Still applied on the redirect Response below.
              }
            });
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.session && data.user) {
      const userId = data.user.id;
      const isNewUser =
        data.user.created_at &&
        new Date(data.user.created_at) > new Date(Date.now() - 60000);

      if (isNewUser) {
        await trackAppRegister(userId);
        await assignUserToCohort(userId, "organic", "oauth_signup");
      }

      // SHIFT applicants skip onboarding: linking Discord right after applying
      // is the whole signup. The provider token only exists here, so the join
      // runs now.
      const shiftJoinToken = tokenFromShiftJoinPath(next);
      if (shiftJoinToken) {
        const joinError = await completeShiftJoin({
          token: shiftJoinToken,
          user: data.user,
          providerToken: data.session.provider_token,
        });
        const target = new URL(shiftJoinPath(shiftJoinToken), origin);
        if (joinError) target.searchParams.set("error", joinError);
        return redirectWithCookies(target, pendingCookies);
      }

      // Any other /shift page (SeedStack, the alumni board): SHIFT students
      // never onboard, so no detour through /onboard either.
      const elementalToken = tokenFromElementalJoinPath(next);
      if (elementalToken) {
        const outcome = await completeElementalDiscordLink({
          token: elementalToken,
          user: data.user,
          providerToken: data.session.provider_token,
          linkState: cookieStore.getAll().find((c) => c.name === DISCORD_LINK_STATE_COOKIE)?.value ?? null,
        });
        const target = new URL(elementalLinkReturnPath(next, elementalToken), origin);
        target.searchParams.set("discord", outcome);
        // The state is single use either way: drop the cookie.
        pendingCookies.push({ name: DISCORD_LINK_STATE_COOKIE, value: "", options: discordLinkStateCookieOptions(0) });
        return redirectWithCookies(target, pendingCookies);
      }

      // The permanent Discord link (HAC-117): a Discord sign-in there finishes
      // the account's paid sign-up (link, server, team room) in the same trip.
      if (isElementalDiscordPage(next)) {
        const outcome = await completeElementalDiscordFromAccount({
          user: data.user,
          providerToken: data.session.provider_token,
          eventSlug: ELEMENTAL.slug,
        });
        const target = new URL(ELEMENTAL_DISCORD_PAGE, origin);
        if (outcome) target.searchParams.set("discord", outcome);
        return redirectWithCookies(target, pendingCookies);
      }

      // SHIFT and hackathon participants sign up through Discord and never onboard;
      // nor does adding Discord to an account on SHIFT High's link page.
      if (isShiftPath(next) || isHackathonPath(next) || isShiftHighDiscordPage(next)) {
        return redirectWithCookies(new URL(next, origin), pendingCookies);
      }

      let profileData = null;
      let profileError = null;
      let retryCount = 0;
      const maxRetries = 3;

      while (retryCount < maxRetries) {
        const waitTime = 200 + retryCount * 300;
        await new Promise((resolve) => setTimeout(resolve, waitTime));

        const result = await supabase
          .rpc("get_my_profile")
          .select(`${PROFILE_COMPLETION_SELECT}, is_onboarded`)
          .single();

        profileData = result.data;
        profileError = result.error;

        if (!profileError) {
          break;
        }

        if (profileError.code !== "PGRST116") {
          break;
        }

        retryCount++;
      }

      let redirectTo = next;

      if (profileError && profileError.code === "PGRST116") {
        console.error("Profile creation trigger failed for user:", userId);
        return redirectWithCookies(
          new URL("/auth/auth-code-error?error=profile_creation_failed", origin),
          pendingCookies
        );
      } else if (profileError) {
        console.error("Error fetching profile:", profileError);
        return redirectWithCookies(
          new URL(
            `/auth/auth-code-error?error=profile_fetch_failed&details=${encodeURIComponent(profileError.message)}`,
            origin
          ),
          pendingCookies
        );
      }

      if (profileData) {
        const { data: guardianConsent } = await supabase
          .from("profile_guardian_consents")
          .select("guardian_phone, guardian_relationship, consent_confirmed_at")
          .eq("user_id", userId)
          .maybeSingle();

        if (
          (!isProfileComplete(profileData, guardianConsent) ||
            !profileData.is_onboarded) &&
          !(await hasHackathonRegistration(supabase))
        ) {
          // Carry the destination through onboarding, otherwise a first-time
          // signup arriving from a join link loses where they were headed.
          redirectTo =
            next === "/me" ? "/onboard" : `/onboard?next=${encodeURIComponent(next)}`;
        }
      }

      return redirectWithCookies(new URL(redirectTo, origin), pendingCookies);
    }
  }

  // OAuth failures must preserve the applicant's destination and offer a
  // Discord-specific retry, rather than sending them to generic onboarding.
  const failedShiftJoinToken = tokenFromShiftJoinPath(next);
  if (failedShiftJoinToken) {
    const retry = new URL(shiftJoinPath(failedShiftJoinToken), origin);
    retry.searchParams.set("error", shiftDiscordAuthError(searchParams));
    return NextResponse.redirect(retry);
  }

  // The SHIFT island signs in with Discord too: back to the island with a
  // reason it can show, instead of the generic error page.
  const failedElementalToken = tokenFromElementalJoinPath(next);
  if (failedElementalToken) {
    const retry = new URL(elementalLinkReturnPath(next, failedElementalToken), origin);
    const reason = shiftDiscordAuthError(searchParams);
    // Linking a Discord the signed-in account already has: nothing failed, so
    // finish the sign-up with the session instead (no provider token, so the
    // page offers the invite link if they aren't in the server yet).
    const toSelf = reason === "discord_identity_exists" && isAlreadyLinkedToSelf(searchParams);
    if (toSelf) {
      const cookieStore = await cookies();
      const { data } = await (await createClient()).auth.getUser();
      if (data.user) {
        const outcome = await completeElementalDiscordLink({
          token: failedElementalToken,
          user: data.user,
          providerToken: null,
          linkState: cookieStore.getAll().find((c) => c.name === DISCORD_LINK_STATE_COOKIE)?.value ?? null,
        });
        retry.searchParams.set("discord", outcome);
        const response = NextResponse.redirect(retry);
        response.cookies.set(DISCORD_LINK_STATE_COOKIE, "", discordLinkStateCookieOptions(0));
        return response;
      }
    }
    // A Discord account without a verified email is the common failure, and
    // the student can fix it themselves, so it gets its own message; so does a
    // Discord that belongs to another account (a shared device, usually).
    retry.searchParams.set(
      "discord",
      reason === "discord_email" ? "email" : reason === "discord_identity_exists" && !toSelf ? "identity_taken" : "auth"
    );
    return NextResponse.redirect(retry);
  }

  // A refused Discord sign-in on the permanent link: back there with a reason it can show.
  if (isElementalDiscordPage(next)) {
    const back = new URL(ELEMENTAL_DISCORD_PAGE, origin);
    back.searchParams.set("discord", shiftDiscordAuthError(searchParams) === "discord_email" ? "email" : "auth");
    return NextResponse.redirect(back);
  }

  // SHIFT High's link page (the Discord bot's button): back there with a reason
  // it can show. A Discord already on this same account is no failure.
  if (isShiftHighDiscordPage(next)) {
    const back = new URL(SHIFT_HIGH_DISCORD_PAGE, origin);
    const outcome = shiftHighDiscordOutcome(shiftDiscordAuthError(searchParams), isAlreadyLinkedToSelf(searchParams));
    if (outcome) back.searchParams.set("discord", outcome);
    return NextResponse.redirect(back);
  }

  const nextPath = next.split(/[?#]/)[0];
  if (nextPath === "/shift/island" || nextPath.startsWith("/shift/island/")) {
    const retry = new URL("/shift/island", origin);
    retry.searchParams.set("auth_error", shiftDiscordAuthError(searchParams));
    return NextResponse.redirect(retry);
  }

  const errorRedirect = new URL("/auth/auth-code-error", origin);
  errorRedirect.searchParams.set("next", next);
  for (const key of ["error", "error_code", "error_description"]) {
    const value = searchParams.get(key);
    if (value) errorRedirect.searchParams.set(key, value);
  }

  return NextResponse.redirect(errorRedirect);
}
