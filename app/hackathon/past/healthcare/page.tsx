import { cookies } from "next/headers";
import { getSessionParticipant } from "@/lib/hackathon/db";
import { SESSION_COOKIE } from "@/lib/hackathon/auth";
import { HealthcarePast } from "@/components/hackathon/past/HealthcarePast";
import styles from "@/components/hackathon/past/healthcare.module.css";
import { SiteChrome } from "@/components/site/SiteChrome";
import { Metadata } from "next";

/**
 * The Next Decade: Healthcare (2026), the first hackathon. It used to live
 * at /hackathon; that page is now the current hackathon. Its participant
 * pages (/hackathon/login, /dashboard, /team, ...) still work as before.
 */
export const metadata: Metadata = {
  title: "Healthcare Hackathon 2026 | The Next Decade",
  description: "Join the Next Decade Hackathon to build the future of Preventive & Predictive Healthcare and Mental Health.",
};

export default async function HealthcareHackathonPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  let isLoggedIn = false;
  if (token) {
    try {
      const participant = await getSessionParticipant(token);
      isLoggedIn = !!participant;
    } catch {
      isLoggedIn = false;
    }
  }

  return (
    <SiteChrome src="hackathon" stars className={styles.sea}>
      <HealthcarePast isLoggedIn={isLoggedIn} />
    </SiteChrome>
  );
}
