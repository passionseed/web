import { redirect } from "next/navigation";

/** Mentor approval moved to its own tab of the hackathon admin (2026-12-05). */
export default function AdminElementalMentorsMoved() {
  redirect("/admin/hackathon/mentors");
}
