import { NextResponse } from "next/server";

import { isTrialPerson, stopTrialOn, TRIAL_PEOPLE } from "@/lib/shift-high/stopTrial";
import { createClient } from "@/utils/supabase/server";

/** Signs in as one of the trial's two made-up students. Exists only on the trial site. */
export async function POST(request: Request) {
  const password = process.env.SHIFT_STOP_TRIAL_PASSWORD;
  if (!stopTrialOn() || !password) return new NextResponse(null, { status: 404 });
  const who = (await request.formData()).get("who");
  if (!isTrialPerson(who)) return new NextResponse(null, { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: TRIAL_PEOPLE[who], password });
  if (error) {
    console.error("Trial sign-in failed:", error.message);
    return new NextResponse("Trial sign-in failed", { status: 502 });
  }
  const response = new NextResponse(null, { status: 303, headers: { Location: "/shift-high/stop-trial" } });
  // The made-up students have no sign-up answers: mark them as past the sign-up form (utils/supabase/proxy.ts).
  response.cookies.set("ps_onboarded", data.user.id, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 });
  return response;
}
