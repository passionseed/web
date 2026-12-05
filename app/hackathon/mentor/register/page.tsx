import { redirect } from "next/navigation";

/**
 * Closed on 30 Nov 2026 (Big): mentors and problem owners now register on
 * the one owner page, which also picks mentor times. Existing mentor logins
 * and the mentor dashboard keep working.
 */
export default function MentorRegisterPage() {
  redirect("/hackathon/elemental/owner");
}
