import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Emails and Discord accounts, for server code only. Check who is asking
 * before you call these, and send the browser only what that page shows.
 */

const unique = (ids: ReadonlyArray<string | null | undefined>): string[] => [
  ...new Set(ids.filter((id): id is string => Boolean(id))),
];

/** Emails by profile id, for lists. */
export async function profileEmails(
  ids: ReadonlyArray<string | null | undefined>
): Promise<Map<string, string | null>> {
  const wanted = unique(ids);
  if (wanted.length === 0) return new Map();

  const { data, error } = await createAdminClient().from("profiles").select("id, email").in("id", wanted);
  if (error) throw new Error(`Could not load emails: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.id as string, (row.email as string | null) ?? null]));
}

export type LoginAccount = {
  /** The email they sign in with, once confirmed. */
  email: string | null;
  /** The Discord account they signed in with or linked. */
  discordId: string | null;
};

/** What the login itself says about each person. One request each: for a page of people, not a whole list. */
export async function loginAccounts(
  ids: ReadonlyArray<string | null | undefined>
): Promise<Map<string, LoginAccount>> {
  const wanted = unique(ids);
  if (wanted.length === 0) return new Map();

  const admin = createAdminClient();
  const found = await Promise.all(
    wanted.map(async (id): Promise<[string, LoginAccount] | null> => {
      const { data } = await admin.auth.admin.getUserById(id);
      if (!data.user) return null;
      return [id, { email: (data.user.email_confirmed_at && data.user.email) || null, discordId: loginDiscordId(data.user) }];
    })
  );
  return new Map(found.filter((entry) => entry !== null));
}

function loginDiscordId(user: Parameters<typeof extractDiscordIdentity>[0]): string | null {
  const data = user?.identities?.find((identity) => identity.provider === "discord")?.identity_data;
  const id = String(data?.provider_id ?? data?.sub ?? extractDiscordIdentity(user)?.userId ?? "");
  return /^\d{15,22}$/.test(id) ? id : null;
}

/** Where a bot message may go for one person, or null. Never fails: a message is optional. */
export async function discordForMessage(id: string | null | undefined): Promise<string | null> {
  if (!id) return null;
  const accounts = await loginAccounts([id]).catch(() => null);
  return accounts?.get(id)?.discordId ?? null;
}
