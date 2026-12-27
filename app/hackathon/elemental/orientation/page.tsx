import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { OrientationNotFound, OrientationPage, OrientationSignedOut } from "@/components/hackathon/elemental/orientation/OrientationView";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { loadOrientation } from "@/lib/supabase/elemental-orientation";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ขอรู้จักทีมเราอีกนิด · ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
};

/**
 * The orientation form (Angpao, 2026-12-04): eleven questions each participant
 * answers after the orientation call, linked from a slide and the home. Found
 * by the account like the home; answers save to the participant's own paid
 * sign-up and can be changed later.
 */
export default async function ElementalOrientationPage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  let body;
  if (!user || user.is_anonymous) {
    body = <OrientationSignedOut />;
  } else {
    const data = await loadOrientation(user);
    body = data ? <OrientationPage initial={data.initial} saved={data.saved} /> : <OrientationNotFound />;
  }
  return <div className={trirong.variable}>{body}</div>;
}
