import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RFW } from "@/components/request-for-winners/facts";
import { RfwPayPage } from "@/components/request-for-winners/RfwPayPage";
import { elementalPayQr } from "@/lib/hackathon/elemental/pay-qr";
import { getPayByToken } from "@/lib/shift/highInterestStore";
import { createAdminClient } from "@/utils/supabase/admin";
import { SiteChrome } from "@/components/site/SiteChrome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `จ่ายค่าเข้าร่วม ${RFW.paidName} | PassionSeed`,
  // A private link per sign-up.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = await getPayByToken(createAdminClient(), token).catch(() => null);
  if (!row) notFound();
  // The QR with the amount filled in (our PromptPay ID from PROMPTPAY_ID), or null for the printed QR.
  const qrSrc = RFW.priceBaht ? await elementalPayQr(RFW.priceBaht) : null;
  return (
    <SiteChrome src="request-for-winners">
      <RfwPayPage token={token} row={row} qrSrc={qrSrc} />
    </SiteChrome>
  );
}
