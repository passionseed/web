import { decideSessionRedirect, type RedirectDeps } from "../session-redirect";
import {
  cleanSessionUrl,
  clipLines,
  mergeSessions,
  parseClipLines,
  parseOverrideRow,
  parseSessionSource,
  resolveSessionLink,
  sessionAt,
  sessionFeed,
  sessionLinks,
  SESSIONS,
  trackedPath,
} from "../sessions";

const ENLAW = "enlaw-2026-12-06";

describe("sessions registry", () => {
  test("seeded from the guidebook: EnLAW has its six talk clips, eight Q&A clips and the Shorts playlist, no full recording yet", () => {
    const enlaw = SESSIONS.find((s) => s.id === ENLAW)!;
    expect(enlaw.title).toBe("ทอล์กพิเศษจาก EnLAW");
    expect(enlaw.clips).toHaveLength(14);
    expect(enlaw.clips[6].url).toMatch(/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]{25,}\/view$/);
    expect(enlaw.clips[0].url).toBe("https://youtu.be/p2bZXXqQ3oA");
    expect(enlaw.shortsUrl).toMatch(/^https:\/\/www\.youtube\.com\/playlist\?list=/);
    expect(enlaw.fullUrl).toBeNull();
    // Pitching is tonight: an empty slot staff fill in.
    expect(sessionLinks(SESSIONS.find((s) => s.id === "pitching-2026-12-07")!)).toEqual([]);
  });

  test("the Chiang Mai talk and the Mekong School Q&A are sessions, in date order, titled", () => {
    const ids = SESSIONS.map((s) => s.id);
    expect(ids.slice(ids.indexOf(ENLAW))).toEqual([ENLAW, "chiangmai-2026-12-06", "mekong-2026-12-07", "pitching-2026-12-07"]);
    const chiangmai = SESSIONS.find((s) => s.id === "chiangmai-2026-12-06")!;
    expect(chiangmai.title).toBe("ทอล์กพิเศษจากสภาลมหายใจเชียงใหม่");
    expect(chiangmai.clips).toHaveLength(10);
    // Its title comes from the guidebook once the Mekong workshop is there; the fallback says the same.
    expect(SESSIONS.find((s) => s.id === "mekong-2026-12-07")!.title).toBe("Q&A กับโฮงเฮียนแม่น้ำของ");
    for (const s of SESSIONS) expect(s.title).not.toBe(s.id); // no bare ids on the board
  });

  test("every seeded link passes the link rule", () => {
    for (const s of SESSIONS) for (const l of sessionLinks(s)) expect(cleanSessionUrl(l.url)).toBe(l.url);
  });

  test("staff overrides win, null keeps the seed, [] clears clips, unknown sessions ignored", () => {
    const merged = mergeSessions([
      { sessionId: ENLAW, speaker: null, fullUrl: "https://youtu.be/AAAAAAAAAAA", shortsUrl: null, clips: [] },
      { sessionId: "nope", speaker: "x", fullUrl: null, shortsUrl: null, clips: null },
    ]);
    const enlaw = merged.find((s) => s.id === ENLAW)!;
    expect(enlaw.fullUrl).toBe("https://youtu.be/AAAAAAAAAAA");
    expect(enlaw.speaker).toBe(SESSIONS.find((s) => s.id === ENLAW)!.speaker);
    expect(enlaw.clips).toEqual([]);
    expect(merged).toHaveLength(SESSIONS.length);
  });

  test("override rows are cleaned: bad links dropped", () => {
    expect(
      parseOverrideRow({ session_id: ENLAW, speaker: "  A  B ", full_url: "http://youtu.be/x", shorts_url: null, clips: [{ title: "t", url: "https://evil.example/x" }, { url: "https://youtu.be/BBBBBBBBBBB" }] })
    ).toEqual({ sessionId: ENLAW, speaker: "A B", fullUrl: null, shortsUrl: null, clips: [{ title: "คลิป 1", url: "https://youtu.be/BBBBBBBBBBB" }] });
    expect(parseOverrideRow({ session_id: "Bad Id" })).toBeNull();
  });

  test("link rule: https YouTube or Google Drive only", () => {
    expect(cleanSessionUrl("https://youtu.be/abc")).toBe("https://youtu.be/abc");
    expect(cleanSessionUrl("https://drive.google.com/file/d/x")).toBe("https://drive.google.com/file/d/x");
    expect(cleanSessionUrl("http://youtu.be/abc")).toBeNull();
    expect(cleanSessionUrl("https://youtube.com.evil.example/x")).toBeNull();
    expect(cleanSessionUrl("https://user:pw@youtu.be/x")).toBeNull();
    expect(cleanSessionUrl("javascript:alert(1)")).toBeNull();
  });

  test("clip box round-trips; bad lines are counted", () => {
    const clips = [{ title: "One", url: "https://youtu.be/AAAAAAAAAAA" }];
    expect(parseClipLines(clipLines(clips))).toEqual({ clips, refused: 0 });
    expect(parseClipLines("https://youtu.be/x\nbad | https://evil.example\n")).toEqual({ clips: [{ title: "คลิป 1", url: "https://youtu.be/x" }], refused: 1 });
  });

  test("sources, tracked paths, calendar match, feed carries no target URLs", () => {
    expect(parseSessionSource("Discord")).toBe("discord");
    expect(parseSessionSource("evil")).toBe("link");
    expect(parseSessionSource(null)).toBe("link");
    expect(trackedPath(ENLAW, "clip-1", "island")).toBe(`/hackathon/elemental/go/${ENLAW}/clip-1?src=island`);
    expect(sessionAt(SESSIONS, "2026-12-05", "19:00")?.id).toBe("build-2026-12-05");
    expect(sessionAt(SESSIONS, "2026-12-05", null)).toBeNull();
    expect(JSON.stringify(sessionFeed(SESSIONS))).not.toContain("youtu");
  });
});

describe("redirect allowlist", () => {
  test("only registry links resolve", () => {
    expect(resolveSessionLink(SESSIONS, ENLAW, "clip-1")?.link.url).toBe("https://youtu.be/p2bZXXqQ3oA");
    expect(resolveSessionLink(SESSIONS, ENLAW, "CLIP-1")?.link.key).toBe("clip-1");
    expect(resolveSessionLink(SESSIONS, ENLAW, "clip-99")).toBeNull();
    expect(resolveSessionLink(SESSIONS, ENLAW, "full")).toBeNull(); // empty slot
    expect(resolveSessionLink(SESSIONS, "nope", "clip-1")).toBeNull();
    expect(resolveSessionLink(SESSIONS, ENLAW, "https://evil.example")).toBeNull();
    expect(resolveSessionLink(SESSIONS, "../x", "clip-1")).toBeNull();
    expect(resolveSessionLink(SESSIONS, undefined, undefined)).toBeNull();
  });
});

describe("tracked redirect", () => {
  function deps(viewer: Awaited<ReturnType<RedirectDeps["viewer"]>>) {
    const record = jest.fn(async () => true);
    const d: RedirectDeps = {
      sessions: async () => SESSIONS,
      viewer: async () => viewer,
      visitorHash: () => "h".repeat(64),
      record,
    };
    return { d, record };
  }

  test("signed out: 302 to the registry URL, one anonymous open with the source", async () => {
    const { d, record } = deps(null);
    const r = await decideSessionRedirect(ENLAW, "shorts", "discord", d);
    expect(r.status).toBe(302);
    if (r.status !== 302) return;
    expect(r.location).toBe(SESSIONS.find((s) => s.id === ENLAW)!.shortsUrl);
    await r.record();
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ source: "discord", viewer: null, visitorHash: "h".repeat(64) }));
    expect((record.mock.calls[0] as unknown as [{ link: { key: string; kind: string } }])[0].link).toMatchObject({ key: "shorts", kind: "shorts" });
  });

  test("signed in: the server-resolved user and team, no visitor hash", async () => {
    const viewer = { userId: "00000000-0000-4000-8000-000000000001", teamId: "00000000-0000-4000-8000-0000000000aa" };
    const { d, record } = deps(viewer);
    const r = await decideSessionRedirect(ENLAW, "clip-2", "island", d);
    expect(r.status).toBe(302);
    if (r.status === 302) await r.record();
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ viewer, visitorHash: null, source: "island" }));
  });

  test("wrong session or link: 404 and nothing recorded", async () => {
    const { d, record } = deps(null);
    expect((await decideSessionRedirect("not-a-session", "clip-1", "discord", d)).status).toBe(404);
    expect((await decideSessionRedirect(ENLAW, "full", "discord", d)).status).toBe(404);
    expect(record).not.toHaveBeenCalled();
  });
});

describe("review fixes (Grok)", () => {
  test("a link on an allowed host but another port is refused", () => {
    expect(cleanSessionUrl("https://youtu.be:8443/abc")).toBeNull();
    expect(cleanSessionUrl("https://youtu.be/abc")).toBe("https://youtu.be/abc");
  });
});
