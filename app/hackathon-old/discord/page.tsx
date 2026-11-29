import { redirect } from "next/navigation";

/**
 * Old short link from the 2026 healthcare hackathon. Its Discord invite
 * expired, and the current event's invite is shown only on a paid
 * participant's own sign-up page (lib/hackathon/elemental/community-links.ts),
 * so this sends visitors to the current hackathon instead of a dead invite.
 */
export default function HackathonDiscordRedirect() {
  redirect("/hackathon/elemental");
}
