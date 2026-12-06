import { parseSessionSource, resolveSessionLink, type SessionLink, type SessionSource, type SpeakerSession } from "./sessions";

/**
 * The tracked redirect's decision, apart from Next so the tests can drive it:
 * /hackathon/elemental/go/<session>/<link>?src=... → the registry's URL for
 * that link, or 404. The open is recorded with the signed-in user and team
 * (resolved on the server, never from the request), or as one anonymous
 * daily visitor when signed out.
 */

export interface RedirectViewer {
  userId: string;
  teamId: string | null;
}

export interface RedirectDeps {
  sessions: () => Promise<readonly SpeakerSession[]>;
  viewer: () => Promise<RedirectViewer | null>;
  visitorHash: () => string | null;
  record: (input: {
    session: SpeakerSession;
    link: SessionLink;
    source: SessionSource;
    viewer: RedirectViewer | null;
    visitorHash: string | null;
  }) => Promise<unknown>;
}

export type RedirectDecision =
  | { status: 302; location: string; record: () => Promise<unknown> }
  | { status: 404 };

export async function decideSessionRedirect(
  sessionId: string,
  linkKey: string,
  src: string | null,
  deps: RedirectDeps
): Promise<RedirectDecision> {
  const hit = resolveSessionLink(await deps.sessions(), sessionId, linkKey);
  if (!hit) return { status: 404 };
  const source = parseSessionSource(src);
  // Who is asking is read now (cookies belong to this request); the write can run after the response.
  const viewer = await deps.viewer();
  const hash = viewer ? null : deps.visitorHash();
  return {
    status: 302,
    location: hit.link.url,
    record: () => deps.record({ session: hit.session, link: hit.link, source, viewer, visitorHash: hash }),
  };
}
