"use client";

import { useEffect, useState } from "react";

import { rememberedPageToken } from "../RememberMyPage";
import { EditorialLink } from "../share/ui";

/**
 * "สมัครไว้แล้ว? หาหน้าของฉัน" on the sign-up form. On a phone that has opened
 * its own sign-up page before, it goes straight there; anywhere else it opens
 * the find-my-page screen, which sends the page link to the sign-up email.
 */
export function FindMyPageLink({ demo }: { demo?: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => setToken(rememberedPageToken()), []);
  const href = token ? `/hackathon/join/${token}` : demo ? "/hackathon/join/find?demo=1" : "/hackathon/join/find";
  return (
    <EditorialLink href={href} size="sm">
      สมัครไว้แล้ว? หาหน้าของฉัน
    </EditorialLink>
  );
}
