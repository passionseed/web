import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

/** A small local stand-in for Supabase Auth and REST: enough for /me and /onboard to run their real code. */

export type Account = {
  onboarded: boolean;
  user: { id: string; email: string; user_metadata: Record<string, unknown> } & Record<string, unknown>;
  onboarding: Record<string, unknown> | null;
};

const accounts = new Map<string, Account>();
/** Accounts whose next saves to Auth fail. */
export const failing = new Set<Account>();

export function addAccount(onboarded: boolean, onboarding: Record<string, unknown> | null = null) {
  const id = randomUUID();
  const account: Account = {
    onboarded,
    onboarding,
    user: {
      id,
      email: `${id}@example.invalid`,
      aud: "authenticated",
      role: "authenticated",
      is_anonymous: false,
      created_at: "2026-01-01T00:00:00Z",
      app_metadata: { provider: "discord", providers: ["discord"] },
      user_metadata: {},
      identities: [],
    },
  };
  const expires_at = Math.floor(Date.now() / 1000) + 365 * 86_400;
  const part = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
  const access_token = [part({ alg: "HS256", typ: "JWT" }), part({ sub: id, exp: expires_at, role: "authenticated" }), "bG9jYWw"].join(".");
  accounts.set(access_token, account);
  const session = { access_token, refresh_token: id, expires_in: 365 * 86_400, expires_at, token_type: "bearer", user: account.user };
  return { account, cookie: `base64-${part(session)}` };
}

export const standIn = createServer(async (req, res) => {
  const { pathname } = new URL(req.url!, "http://127.0.0.1");
  const account = accounts.get(req.headers.authorization?.replace(/^Bearer /, "") ?? "");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] ?? "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  const send = (value: unknown, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  if (req.method === "OPTIONS") return send({});
  if (pathname === "/auth/v1/user") {
    if (!account) return send({ code: 401, error_code: "bad_jwt", msg: "bad jwt" }, 401);
    if (req.method === "PUT") {
      if (failing.has(account)) return send({ code: 500, error_code: "unexpected_failure", msg: "down" }, 500);
      // Auth merges metadata key by key, as the real one does.
      Object.assign(account.user.user_metadata, JSON.parse(raw || "{}").data);
    }
    return send(account.user);
  }
  if (pathname.startsWith("/rest/v1/")) {
    const table = pathname.slice("/rest/v1/".length);
    const one = String(req.headers.accept).includes("vnd.pgrst.object");
    const rows = (found: object | null) => (one && found ? send(found) : send(found ? [found] : []));
    if (table === "rpc/get_my_profile" && account) {
      const done = account.onboarded;
      return rows({ full_name: "Demo", username: "demo", date_of_birth: done ? "2000-01-01" : null, is_onboarded: done, education_level: null });
    }
    // Terms already accepted: their dialog would cover the page.
    if (table === "profiles") return rows({ id: account?.user.id, tos_accepted_at: "2026-01-01T00:00:00Z", tos_version: "2025-01-24" });
    if (table === "onboarding_state") {
      if (req.method === "POST") {
        const row = JSON.parse(raw);
        const owner = [...accounts.values()].find((a) => a.user.id === row.user_id);
        if (owner) owner.onboarding = row;
        return send([], 201);
      }
      return rows(account?.onboarding ?? null);
    }
    return send([]);
  }
  return send({}, 404);
});
