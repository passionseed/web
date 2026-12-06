import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import type { CalendarEvent } from "@/lib/hackathon/elemental/mentor-calendar-sync";

/**
 * The few Google calls the mentor calendar sync needs: the sign-in exchange,
 * a fresh access token, and writes to the one calendar this app made. Plain
 * fetch, no Google SDK.
 *
 * The scope lets the app make its own calendar and touch only that one. It
 * cannot read or change anything else in the mentor's Google Calendar.
 */

export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
export const CALENDAR_NAME = "PassionSeed Mentor";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/calendar/v3";

export type GoogleConfig = { clientId: string; clientSecret: string };

/** The Google sign-in app's keys, or null while they are not set (the feature then stays hidden). */
export function googleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function consentUrl(config: GoogleConfig, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: CALENDAR_SCOPE,
    // offline + consent: Google hands back a refresh token every time, so a
    // mentor who reconnects is never left without one.
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

// --- The stored refresh token, encrypted with a key made from the client secret ---

const keyOf = (config: GoogleConfig) => createHash("sha256").update(`mentor-calendar:${config.clientSecret}`).digest();

export function sealToken(config: GoogleConfig, token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyOf(config), iv);
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

/** The token back, or null when it cannot be read (the secret changed, or the value was damaged). */
export function openToken(config: GoogleConfig, sealed: string): string | null {
  try {
    const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", keyOf(config), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// --- Tokens ---

async function tokenCall(body: Record<string, string>): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body), cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

/** Trades the sign-in code for tokens. Null when Google refuses, or the mentor did not grant the calendar permission. */
export async function exchangeCode(config: GoogleConfig, code: string, redirectUri: string): Promise<{ refreshToken: string; accessToken: string } | null> {
  const { ok, data } = await tokenCall({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" });
  const granted = typeof data.scope === "string" ? data.scope.split(" ") : [];
  if (!ok || typeof data.refresh_token !== "string" || typeof data.access_token !== "string" || !granted.includes(CALENDAR_SCOPE)) return null;
  return { refreshToken: data.refresh_token, accessToken: data.access_token };
}

/** "revoked": the mentor removed the app's access in Google, so the connection is over. */
export async function freshAccessToken(config: GoogleConfig, refreshToken: string): Promise<{ accessToken: string } | "revoked" | "failed"> {
  const { ok, data } = await tokenCall({ refresh_token: refreshToken, client_id: config.clientId, client_secret: config.clientSecret, grant_type: "refresh_token" });
  if (ok && typeof data.access_token === "string") return { accessToken: data.access_token };
  return data.error === "invalid_grant" ? "revoked" : "failed";
}

/** Best effort: tells Google to forget the token when a mentor disconnects. */
export async function revokeToken(token: string): Promise<void> {
  await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }), cache: "no-store" }).catch(() => undefined);
}

// --- Calendar writes ---

async function api(accessToken: string, method: string, path: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${accessToken}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = res.status === 204 ? {} : ((await res.json().catch(() => ({}))) as Record<string, unknown>);
  return { status: res.status, data };
}

const ok = (status: number) => status >= 200 && status < 300;

/** Makes the app's own calendar in the mentor's account and returns its id. */
export async function createCalendar(accessToken: string): Promise<string | null> {
  const { status, data } = await api(accessToken, "POST", "/calendars", { summary: CALENDAR_NAME, timeZone: "Asia/Bangkok" });
  return ok(status) && typeof data.id === "string" ? data.id : null;
}

export type WriteResult = "ok" | "calendar_gone" | "failed";

/**
 * Writes one talk: replaces the event when it exists, adds it when it does
 * not. An event the mentor deleted by hand comes back, since Google keeps the
 * id and a replace with status "confirmed" restores it.
 */
export async function putEvent(accessToken: string, calendarId: string, event: CalendarEvent): Promise<WriteResult> {
  const base = `/calendars/${encodeURIComponent(calendarId)}/events`;
  const body = { ...event, status: "confirmed" };
  const replaced = await api(accessToken, "PUT", `${base}/${event.id}`, body);
  if (ok(replaced.status)) return "ok";
  if (replaced.status !== 404) return "failed";
  const added = await api(accessToken, "POST", base, body);
  if (ok(added.status)) return "ok";
  // 404 on an insert can only mean the calendar itself is gone.
  return added.status === 404 ? "calendar_gone" : "failed";
}

/** Takes one talk out. Already gone counts as done. */
export async function deleteEvent(accessToken: string, calendarId: string, eventId: string): Promise<WriteResult> {
  const { status } = await api(accessToken, "DELETE", `/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`);
  return ok(status) || status === 404 || status === 410 ? "ok" : "failed";
}
