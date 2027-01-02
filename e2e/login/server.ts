import { createHash, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { app, site, auth } from "./local";
import { addBoardMember, rest, savedProject } from "./store";

const then = "2020-01-01T00:00:00Z";
function account(provider: string, state: string, email = randomUUID() + "@example.invalid") {
  const id = randomUUID();
  return {
    onboarded: state === "complete" || state === "member",
    user: {
      id,
      email,
      aud: "authenticated",
      role: "authenticated",
      is_anonymous: false,
      created_at: state === "new" ? new Date().toISOString() : then,
      app_metadata: { provider, providers: [provider] },
      user_metadata: {},
      identities: [{ id, provider, identity_data: { user_name: "Fixture" } }],
    },
  };
}
type Account = ReturnType<typeof account>;
const sessions = new Map<string, Account>();
const grants = new Map<string, { owner: Account; challenge: string | null; method?: string }>();
const passwords = new Map<string, string>();
const mailbox = new Map<string, string>();
const emails = new Map<string, Account>();

/** `method` is how Supabase Auth says the session began: a reset link is "recovery". */
function session(owner: Account, method = "oauth") {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const json = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
  const access_token = [
    json({ alg: "HS256" }),
    json({
      sub: owner.user.id,
      email: owner.user.email,
      exp,
      session_id: randomUUID(),
      amr: [{ method, timestamp: Math.floor(Date.now() / 1000) }],
    }),
    "bG9jYWw",
  ].join(".");
  sessions.set(access_token, owner);
  return {
    access_token,
    refresh_token: randomUUID(),
    expires_in: 3600,
    expires_at: exp,
    token_type: "bearer",
    user: owner.user,
  };
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url!, auth);
  const { pathname, searchParams: q } = url;
  const bearer = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const current = sessions.get(bearer);
  const method = req.method!;
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin === site ? site : app);
  res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] ?? "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  function send(value: unknown, status = 200) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  }
  if (method === "OPTIONS" || pathname === "/health") return send({});
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw || "{}");
  const fail = () => send({ error: "invalid_grant", message: "Expired or invalid grant" }, 400);

  if (pathname === "/existing-session") {
    // Pre-existing SSR session for signed-in entry points only.
    const provider = q.get("provider") === "apple" ? "apple" : "discord";
    const data = session(account(provider, q.get("state") ?? "returning"));
    const value = Buffer.from(JSON.stringify(data)).toString("base64url");
    res.setHeader("Set-Cookie", "sb-127-auth-token=base64-" + value + "; Path=/; SameSite=Lax");
    return send({});
  }
  if (pathname === "/saved-project") return send(savedProject(q.get("name")!) ?? null);
  if (pathname === "/mail") {
    if (method === "GET") return send(mailbox.get(q.get("email")!) ?? null);
    mailbox.set(body.to[0], body.subject.match(/\d{6}$/)?.[0] ?? body.text.split("\n\n")[1]);
    return send({ id: randomUUID() });
  }
  if (pathname === "/auth/v1/recover") {
    const code = randomUUID();
    const link = new URL(q.get("redirect_to")!);
    if (link.href !== site + "/reset-password") return fail();
    const owner = emails.get(body.email) ?? account("email", "returning", body.email);
    emails.set(body.email, owner);
    grants.set(code, { owner, challenge: body.code_challenge, method: "recovery" });
    link.searchParams.set("code", code);
    mailbox.set(body.email, link.href);
    return send({});
  }
  if (pathname === "/auth/v1/user/identities/authorize") {
    if (!current) return fail();
    const target = new URL("/auth/v1/authorize", auth);
    target.search = url.search;
    target.searchParams.set("link", current.user.id);
    return send({ url: target.href });
  }
  if (pathname === "/auth/v1/authorize") {
    const callback = new URL(q.get("redirect_to")!);
    const provider = q.get("provider")!;
    const challenge = q.get("code_challenge");
    if (
      callback.origin !== app ||
      callback.pathname !== "/auth/callback" ||
      !["google", "discord"].includes(provider) ||
      !challenge
    )
      return fail();
    const state = req.headers.cookie?.match(/fixture=(\w+)/)?.[1] ?? "returning";
    if (["cancel", "error", "unverified"].includes(state)) {
      callback.searchParams.set("error", state === "cancel" ? "access_denied" : "server_error");
      if (state === "unverified") callback.searchParams.set("error_code", "provider_email_needs_verification");
    } else {
      const linked = [...sessions.values()].find((a) => a.user.id === q.get("link"));
      const owner = linked ?? account(provider, state);
      if (state === "member") addBoardMember(owner.user.id);
      if (linked) linked.user.identities.push(...account(provider, state).user.identities);
      const code = randomUUID();
      grants.set(code, { owner, challenge });
      callback.searchParams.set("code", code);
    }
    res.writeHead(302, { Location: callback.href });
    return res.end();
  }
  if (pathname === "/auth/v1/token" && q.get("grant_type") === "pkce") {
    const grant = grants.get(body.auth_code);
    if (
      !grant ||
      !body.code_verifier ||
      grant.challenge !== createHash("sha256").update(body.code_verifier).digest("base64url")
    )
      return fail();
    grants.delete(body.auth_code);
    return send(session(grant.owner, grant.method));
  }
  if (pathname === "/auth/v1/token" && q.get("grant_type") === "password") {
    const owner = emails.get(body.email);
    if (!owner || passwords.get(body.email) !== body.password)
      return send({ code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
    return send(session(owner, "password"));
  }
  if (pathname === "/auth/v1/user") {
    if (!current || (method === "PUT" && !body.password)) return fail();
    if (method === "PUT") passwords.set(current.user.email, body.password);
    return send(current.user);
  }
  if (pathname === "/auth/v1/logout") {
    if (q.get("scope") === "others") {
      for (const [token, owner] of sessions) if (owner === current && token !== bearer) sessions.delete(token);
    } else sessions.delete(bearer);
    return send({});
  }
  if (pathname === "/auth/v1/admin/users") {
    const owner = account("email", "new", body.email);
    emails.set(body.email, owner);
    return send(owner.user);
  }
  if (pathname === "/auth/v1/admin/generate_link") {
    const owner = emails.get(body.email);
    if (!owner) return fail();
    const hashed_token = randomUUID();
    grants.set(hashed_token, { owner, challenge: null });
    return send({ ...owner.user, hashed_token, verification_type: "magiclink" });
  }
  if (pathname === "/auth/v1/verify") {
    const grant = grants.get(body.token_hash);
    if (!grant || grant.challenge !== null || body.type !== "magiclink") return fail();
    grants.delete(body.token_hash);
    return send(session(grant.owner));
  }
  if (pathname.startsWith("/rest/v1/")) {
    const table = pathname.slice("/rest/v1/".length);
    if (table === "rpc/has_hackathon_registration") return send(false);
    const rows = rest(table, method, q, body, current?.user.id, current?.onboarded);
    if (rows) {
      const single = req.headers.accept?.includes("vnd.pgrst.object");
      return send(single ? rows[0] ?? null : rows);
    }
    console.warn("Unmodelled REST route", method, table);
  }
  return send({ message: "No fixture" }, 404);
}

createServer((req, res) => {
  handle(req, res).catch(() => {
    res.writeHead(500);
    res.end();
  });
}).listen(Number(new URL(auth).port), "127.0.0.1");
