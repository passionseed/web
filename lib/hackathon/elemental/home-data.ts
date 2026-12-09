import "server-only";

import type { User } from "@supabase/supabase-js";

import type { ElementKey } from "@/lib/elemental/core/elements";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { loadOwnTeamBoardHref, teamBoardOnOtherAccount } from "@/lib/supabase/elemental-boards";
import { loadTeamRoom } from "@/lib/supabase/elemental-team-room";
import { getRegistrationByToken, homePayTokenFor, paidSeatOnOtherAccount } from "@/lib/supabase/hackathon-event-registrations";
import { loadIslandTeam, loadWebTeamElement, teamElementNow } from "@/lib/supabase/elemental-team-element";
import { storyProofStatus } from "@/lib/supabase/hackathon-story-proofs";
import { studentsOpen } from "@/lib/supabase/elemental-demo-day-letters";
import { findInvitedStudent, loadRsvp } from "@/lib/supabase/elemental-demo-day-rsvp";
import { loadTeamStyleCard, readBoardName } from "@/lib/supabase/hackathon-team-style";

import { loadBeforeStart } from "./before-start";
import { rsvpState } from "./demo-day-rsvp";
import { elementalCommunityLinks, elementalIslandUrl, elementalMentorsUrl, elementalTeamUpUrl } from "./community-links";
import type { HomeData, HomeNameStyle } from "./home-facts";
import { shareOpen } from "./share";
import { boardKey } from "./team-style-board";
import { teamStyleEditable, type BoardYou } from "./team-style-phase";

/** The signed-in student's hackathon home, or null when they have no paid sign-up. */
export async function loadHome(user: User): Promise<HomeData | null> {
  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  if (!token) return null;
  const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
  if (!reg || reg.status !== "paid") return null;
  const owner = { id: reg.id, teamId: reg.team?.id ?? null };
  const editable = teamStyleEditable();
  const shareHref = shareOpen() ? `/hackathon/join/${token}/share` : null;
  const [named, beforeStart, element, nameStyle, teamBoardUrl, teamRoom, demoDay] = await Promise.all([
    // Before the board columns exist, or on a hiccup: no name step rather than a broken page.
    editable ? readBoardName(owner).then((name) => ({ ok: true, name }), () => ({ ok: false, name: null })) : { ok: false, name: null },
    loadBeforeStart(token),
    loadHomeElement(owner.teamId),
    loadNameStyle(reg, shareHref),
    loadOwnTeamBoardHref(user.id, ELEMENTAL_EVENT_EDITION),
    // On any error: no room card rather than a broken home.
    owner.teamId
      ? loadTeamRoom(owner.teamId, owner.id).catch((error: unknown) => {
          console.error("[elemental home] team room", error);
          return null;
        })
      : null,
    loadDemoDay(user),
  ]);
  // No board on this account: is the team's board on the account that holds their Discord?
  const teamBoardOtherAccount = teamBoardUrl ? false : await teamBoardOnOtherAccount(reg.id, ELEMENTAL_EVENT_EDITION);
  return {
    token,
    reg,
    links: elementalCommunityLinks(),
    teamUpUrl: elementalTeamUpUrl(),
    shareHref,
    islandUrl: elementalIslandUrl(),
    mentorsUrl: elementalMentorsUrl(),
    teamBoardUrl,
    teamBoardOtherAccount,
    boardName: named.name,
    canName: named.ok,
    beforeStart,
    element,
    nameStyle,
    teamRoom,
    demoDay,
  };
}

/** The Demo Day card's state for an invited student (Angpao, 2026-12-09). Null when not invited, or on any error: the home never breaks because of it. */
async function loadDemoDay(user: User): Promise<{ state: ReturnType<typeof rsvpState> } | null> {
  try {
    if (!(await studentsOpen())) return null;
    const student = await findInvitedStudent(user);
    if (!student) return null;
    return { state: rsvpState(await loadRsvp(student.memberId)) };
  } catch (error) {
    console.error("[elemental home] demo day", error instanceof Error ? error.message : "error");
    return null;
  }
}

/**
 * The waiting-room preview's data: the same team row the pay page and the
 * editor use (its style already clamped to what the team unlocked, as the
 * lobby shows it), and this person's own Story proof. Null before the board
 * launches or on any error, so the home never breaks because of it.
 */
async function loadNameStyle(reg: { id: string; team: { id: string } | null }, shareHref: string | null): Promise<HomeNameStyle | null> {
  const [card, storyProof] = await Promise.all([loadTeamStyleCard(ELEMENTAL.slug, reg, shareHref), storyProofStatus(reg.id)]);
  if (!card) return null;
  return {
    key: card.key,
    boardName: card.boardName?.trim() || null,
    style: card.style,
    devices: card.devices,
    storyUnlocked: Boolean(card.storyUnlocked),
    storyProof,
    editable: card.editable,
  };
}

/**
 * The signed-in student's own team, for the waiting room to pin with [คุณ]
 * (Big, 2026-12-01: "the viewer's own team easy to spot"). Found by the
 * account like the home, so it works from any tab or a link in Discord, not
 * only after the pay page left its note. Only the team's public board key
 * goes to the page, plus links back to their own home and editor. Null when
 * they have no paid sign-up, or on any error: the lobby then falls back to
 * the pay page's note in this tab.
 */
export async function loadLobbyYou(user: User): Promise<BoardYou | null> {
  try {
    const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
    if (!token) return null;
    const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
    if (!reg || reg.status !== "paid") return null;
    const owner = { id: reg.id, teamId: reg.team?.id ?? null };
    const name = await readBoardName(owner).catch(() => null);
    return {
      key: boardKey({ teamId: owner.teamId, registrationId: reg.id }),
      shareHref: shareOpen() ? `/hackathon/join/${token}/share` : null,
      payHref: "/hackathon/elemental/home",
      editHref: `/hackathon/join/${token}/team`,
      devices: 0,
      named: Boolean(name),
    };
  } catch (error) {
    console.error("[elemental lobby] could not find the viewer's team", error);
    return null;
  }
}

/** The team's element for the home's element card (island first); null when alone, none picked, or it can't be read. */
async function loadHomeElement(teamId: string | null): Promise<ElementKey | null> {
  if (!teamId) return null;
  try {
    const [island, web] = await Promise.all([loadIslandTeam(teamId), loadWebTeamElement(teamId)]);
    return teamElementNow(island, web);
  } catch {
    return null;
  }
}

/**
 * No seat on this account: is this email's paid seat on another account?
 * (Signed in with Google, seat on the Discord account.) Errors read as no.
 */
export async function loadSeatElsewhere(user: User): Promise<{ email: string; discordUsername: string | null; discordLinked: boolean } | null> {
  if (!user.email) return null;
  try {
    const seat = await paidSeatOnOtherAccount(ELEMENTAL.slug, user);
    return seat ? { email: user.email, discordUsername: seat.discordUsername, discordLinked: seat.discordLinked } : null;
  } catch (error) {
    console.error("[elemental home] seat on another account", error);
    return null;
  }
}
