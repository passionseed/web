import { createHash } from "node:crypto";

import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { LiveCertificateApp } from "@/components/hackathon/elemental/certificate/CertificateApp";
import { CertificateError, CertificateSignedOut } from "@/components/hackathon/elemental/certificate/CertificateGates";
import { CertificateShell } from "@/components/hackathon/elemental/certificate/ui";
import { HomeNotFound } from "@/components/hackathon/elemental/home/HomeGate";
import { loadSeatElsewhere } from "@/lib/hackathon/elemental/home-data";
import { loadCertificateOwner, type CertificateOwner } from "@/lib/supabase/elemental-feedback";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เกียรติบัตร Elemental",
  description: "ตอบแบบสอบถามสั้นๆ แล้วรับเกียรติบัตร Elemental Hackathon",
  robots: { index: false, follow: false },
};

const PATH = "/hackathon/elemental/certificate";

/**
 * /hackathon/elemental/certificate (HAC-128): one link for every participant.
 * Signed in the same way as the home; the feedback form first, then the
 * certificate. A student who has answered lands on the certificate.
 */
export default async function ElementalCertificatePage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user || user.is_anonymous) {
    return (
      <div className={trirong.variable}>
        <CertificateSignedOut />
      </div>
    );
  }
  let owner: CertificateOwner | null;
  try {
    owner = await loadCertificateOwner(user);
  } catch (error) {
    console.error("[elemental certificate] load failed", error instanceof Error ? error.message : "error");
    return (
      <div className={trirong.variable}>
        <CertificateError />
      </div>
    );
  }
  if (!owner) {
    return (
      <div className={trirong.variable}>
        <HomeNotFound elsewhere={await loadSeatElsewhere(user)} next={PATH} />
      </div>
    );
  }
  // The browser keeps its copy of the answers under a key from the account, never the id itself.
  const draftKey = createHash("sha256").update(`elemental-feedback:${user.id}`).digest("hex").slice(0, 16);
  return (
    <div className={trirong.variable}>
      <CertificateShell>
        <LiveCertificateApp state={owner.state} draftKey={draftKey} />
      </CertificateShell>
    </div>
  );
}
