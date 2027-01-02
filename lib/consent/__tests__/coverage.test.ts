/** @jest-environment node */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { CLICK_ROUTES } from "@/lib/consent/clickRoutes.fixtures";

/**
 * Every API route that writes must ask for consent first, or say here why it
 * doesn't. A new route fails this test until someone decides.
 */

/** Programs with their own consent step, and callers that are not a signed-in student. */
const OUTSIDE = [
  "admin/", "hackathon/", "shift/", "seedstack/", "whiteboards/", "calendar/",
  "cron/", "webhooks/", "meta/", "line/", "embeddings/", "copilot/", "ops/",
  "debug/", "dev/", "studio/", "cc-research/", "auth/", "consent/", "brief/",
];

const CLICK = "a click: clicks.test.ts proves it can't save typed words";

const NO_ASK: Record<string, string> = {
  "assignments": "instructors create these",
  "assignments/[id]/nodes": "instructors only",
  "assignments/[id]/enroll": "instructors only",
  "assignments/[id]/progress": CLICK,
  "careers/track": CLICK,
  "categories/upload-logo": "admins only",
  "direction/process/[jobId]": "runs a job that /direction/enqueue asked for",
  "expert-interview/chat": "experts without an account, by interview token",
  "expert-interview/force-complete": "debug only",
  "expert-interview/session": "experts without an account, by interview token",
  "expert-interview/submit": "experts without an account, by interview token",
  "expert-interview/upload-photo": "experts without an account, by interview token",
  "maps/[mapId]/enroll": CLICK,
  "maps/[mapId]/progress": CLICK,
  "mentor-sessions/[id]/cancel": "takes something back",
  "music/process": "reads a public song link",
  "my-path/events": CLICK,
  "my-path/radar": CLICK,
  "onboarding/complete": "asks for the same birth date and parent itself",
  "onboarding/reset": "takes something back",
  "pathlab/activities": "only the owner of a seed, and creating one asks",
  "pathlab/ai-chat/test": "staff only",
  "pathlab/assessments": "only the owner of a seed, and creating one asks",
  "pathlab/chat": "staff only",
  "pathlab/content": "only the owner of a seed, and creating one asks",
  "pathlab/days": "only staff or the owner of a seed, and creating one asks",
  "pathlab/generate": "staff only",
  "pathlab/generate/validate": "checks a draft, writes nothing",
  "pathlab/library": "admins only",
  "pathlab/migrate": "admins only",
  "pathlab/npc-conversations/choice": CLICK,
  "pathlab/pages/[id]/activities": "only the owner of a seed, and creating one asks",
  "pathlab/paths/[pathId]/days": "only staff or the owner of a seed, and creating one asks",
  "pathlab/paths/[pathId]/days/[dayNumber]": "only staff or the owner of a seed, and creating one asks",
  "pathlab/preview": "staff only",
  "pathlab/progress": CLICK,
  "pathlab/reports": "instructors only",
  "profiles/shown": "reads names",
  "ps/b2b/phase1": "the team's own tool",
  "rfw/pay/[token]/slip": "pays by link, without an account",
  "seeds/reset-progress": "takes something back",
  "seeds/rooms/[roomId]/grading": "instructors only",
  "trials": CLICK,
  "trials/[token]/parent-updates": "a parent's own email, by link",
  "trials/parent-updates/unsubscribe/[unsubscribeToken]": "a parent, by link",
  "trials/parent-updates/verify/[verificationToken]": "a parent, by link",
  "upload/badge": "admins only",
  "upload/certificate-template": "admins only",
  "work/items": "the team's own tool",
};

const API = join(process.cwd(), "app/api");
const writes = readdirSync(API, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith("/route.ts") && !OUTSIDE.some((prefix) => file.startsWith(prefix)))
  .map((file) => ({ route: file.replace("/route.ts", ""), source: readFileSync(join(API, file), "utf8") }))
  .filter(({ source }) => /export (?:async function|const) (?:POST|PUT|PATCH)\b/.test(source));

it("finds the routes", () => {
  expect(writes.length).toBeGreaterThan(50);
});

it.each(writes)("$route asks first, or has a reason not to", ({ route, source }) => {
  const asks = source.includes("await requireFeatureConsent(");
  expect({ route, decided: asks || route in NO_ASK }).toEqual({ route, decided: true });
  // A reason left behind after a route starts asking would hide the next change.
  expect({ route, both: asks && route in NO_ASK }).toEqual({ route, both: false });
});

/** The ask sits inside an `if`, or a refusal doesn't stop the route: it can also save without a yes. */
const asksSometimes = (source: string) =>
  source.includes("await requireFeatureConsent(") &&
  (/\bif \([^\n]*\) \{\n\s*const consent = await requireFeatureConsent\(/.test(source) || !source.includes("if (!consent.ok"));

it.each(writes)("$route, if it can save without asking, is tried with typed words", ({ route, source }) => {
  // These two ask whenever a name, title or slip comes with the request, and say so in routes.test.ts.
  if (["build-todos/[id]", "trials/[token]/slip"].includes(route)) return;
  const canSaveWithoutAsking = NO_ASK[route] === CLICK || asksSometimes(source);
  expect({ route, tried: !canSaveWithoutAsking || route in CLICK_ROUTES }).toEqual({ route, tried: true });
});
