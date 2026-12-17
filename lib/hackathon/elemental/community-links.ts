/**
 * Where paid Elemental participants go next: the event's LINE group and
 * Discord server. The invite links live in env vars, not in this public repo,
 * and are shown only on a paid person's own page. Both are group spaces,
 * never 1:1 channels (AGENTS.md safeguarding).
 */

const ALLOWED_HOSTS: Record<"line" | "discord", string[]> = {
  line: ["line.me"],
  discord: ["discord.gg", "discord.com"],
};

function safeUrl(raw: string | undefined, kind: "line" | "discord"): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || !ALLOWED_HOSTS[kind].includes(url.hostname)) return null;
    url.search = "";
    return url.toString();
  } catch {
    return null;
  }
}

export function elementalCommunityLinks(env: NodeJS.ProcessEnv = process.env): {
  line: string | null;
  discord: string | null;
} {
  return {
    line: safeUrl(env.ELEMENTAL_LINE_GROUP_URL, "line"),
    discord: safeUrl(env.ELEMENTAL_DISCORD_URL, "discord"),
  };
}

/**
 * The Discord invite a pay page may show (security review of #451). The pay
 * link is shared freely (a parent pays from it), so once the sign-up has an
 * account, only that account, signed in, sees the invite. Before that the
 * page itself is the way in, as it always was. Never because of the page's
 * ?discord= outcome alone: anyone can type that.
 */
export function payPageDiscordInvite(
  invite: string | null,
  { hasAccount, viewerOwns }: { hasAccount: boolean; viewerOwns: boolean },
): string | null {
  return invite && (!hasAccount || viewerOwns) ? invite : null;
}

/**
 * The find-a-team LINE OpenChat (Big, 2026-11-26). Unlike the links above it
 * shows before paying, to people who still need teammates, so they can find a
 * team from their own school or another one. It is a group space too, and is
 * kept out of the public repo the same way.
 */
export function elementalTeamUpUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  return safeUrl(env.ELEMENTAL_TEAMUP_OPENCHAT_URL, "line");
}

/**
 * Whether a sign-up still needs teammates to reach the smallest team: it came
 * alone, or it started or joined a team that is still too small.
 */
export function needsTeammates(
  reg: { memberCount: number; team: { roster: unknown[] } | null },
  teamMin: number,
): boolean {
  return (reg.team ? reg.team.roster.length : reg.memberCount) < teamMin;
}

/** The public island page (app/hackathon/island): every team's plot, the element levels and the legend. */
export const ELEMENTAL_ISLAND_PATH = "/hackathon/island";

/**
 * The Elemental island on the home: the public island page, live since the
 * event opened (the home never linked it before). ELEMENTAL_ISLAND_URL=off
 * hides it. Any other value is ignored: the old setting named a path that has
 * no page (/hackathon/elemental/island).
 */
export function elementalIslandUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.ELEMENTAL_ISLAND_URL?.trim().toLowerCase() === "off" ? null : ELEMENTAL_ISLAND_PATH;
}

/** Where teams book a talk with their problem owner or a mentor (#474). */
export const ELEMENTAL_MENTORS_PATH = "/hackathon/elemental/mentors";

/**
 * The mentors page, once it is live: ELEMENTAL_MENTORS_LIVE=1 (or "true").
 * Off by default, because the page arrives with #474; until then the home
 * shows no mentor card rather than a link to a 404.
 */
export function elementalMentorsUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  const flag = env.ELEMENTAL_MENTORS_LIVE?.trim().toLowerCase();
  return flag === "1" || flag === "true" ? ELEMENTAL_MENTORS_PATH : null;
}
