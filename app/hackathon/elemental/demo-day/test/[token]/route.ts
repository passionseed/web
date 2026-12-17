import { NextResponse, type NextRequest } from "next/server";

import { DD_FORM_PATH, DD_TEST_COOKIE, plausibleTestToken, testCookieOptions } from "@/lib/hackathon/elemental/demo-day-test-session";

/** A staff test link: puts the token in a private cookie and opens the form without it in the address bar. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: DD_FORM_PATH, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  if (plausibleTestToken(token)) response.cookies.set(DD_TEST_COOKIE, token, testCookieOptions());
  else response.cookies.set(DD_TEST_COOKIE, "", testCookieOptions(0));
  return response;
}
