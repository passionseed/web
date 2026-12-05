import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

function getClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export type RegisterLink = {
  id: string;
  token: string;
  note: string | null;
  used: boolean;
  used_by: string | null;
  created_at: string;
  expires_at: string | null;
};

export async function createRegisterLink(note?: string, expiresAt?: Date): Promise<RegisterLink> {
  const token = crypto.randomBytes(24).toString("hex");
  const { data, error } = await getClient()
    .from("hackathon_register_links")
    .insert({
      token,
      note: note || null,
      expires_at: expiresAt?.toISOString() || null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as RegisterLink;
}

export async function listRegisterLinks(): Promise<RegisterLink[]> {
  const { data, error } = await getClient()
    .from("hackathon_register_links")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as RegisterLink[];
}

export async function deleteRegisterLink(id: string): Promise<void> {
  const { error } = await getClient()
    .from("hackathon_register_links")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

export async function getRegisterLinkByToken(token: string): Promise<RegisterLink | null> {
  const now = new Date().toISOString();
  const { data } = await getClient()
    .from("hackathon_register_links")
    .select("*")
    .eq("token", token)
    .eq("used", false)
    .or(`expires_at.is.null,expires_at.gt.${now}`)
    .single();
  return data ?? null;
}

/**
 * Atomically claims the link. Returns false if already used or expired (race
 * guard). One update per expiry case, never one .or(): PostgREST applies an
 * or= filter again to the rows an update returns, which only carry id, so
 * the claim always failed and every invite link answered "used".
 */
export async function claimRegisterLink(token: string): Promise<boolean> {
  const now = new Date().toISOString();
  const unused = () => getClient().from("hackathon_register_links").update({ used: true }).eq("token", token).eq("used", false);
  for (const claim of [() => unused().is("expires_at", null), () => unused().gt("expires_at", now)]) {
    const { data, error } = await claim().select("id");
    if (error) throw new Error(`register link claim failed: ${error.message}`);
    if ((data?.length ?? 0) > 0) return true;
  }
  return false;
}
