/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

const headObject = jest.fn();
const getPresignedPutUrl = jest.fn();

jest.mock("@/lib/backblaze", () => ({
  b2: {
    headObject: (...args: unknown[]) => headObject(...args),
    getPresignedPutUrl: (...args: unknown[]) => getPresignedPutUrl(...args),
  },
}));

import { POST } from "./route";
import { POST as DONE } from "./done/route";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { UPLOADS_WAIT_FOR_APPROVAL } from "@/lib/hackathon/elemental/owner-register";

const SECRET = "test-owner-link-secret";
const SELF = "living-river-k3f9q";
const INVITED = "breathe-bkk";

/** What the bucket holds: a self-registered org has _org.json; staff approval adds _approved.json. */
function bucket(keys: string[]) {
  headObject.mockImplementation(async (key: string) => (keys.includes(key) ? { size: 10 } : null));
}

function body(org: string) {
  return { o: org, el: "water", s: signOwnerLink(org, "water", SECRET), fileName: "clip.mov", fileType: "video/quicktime", fileSize: 1000 };
}

async function call(handler: (request: NextRequest) => Promise<Response>, payload: unknown) {
  const res = await handler(new NextRequest("http://localhost/api/hackathon/elemental/owner-upload", { method: "POST", body: JSON.stringify(payload) }));
  return { status: res.status, json: await res.json() };
}

const env = { ...process.env };
beforeEach(() => {
  jest.clearAllMocks();
  process.env = { ...env, ELEMENTAL_OWNER_LINK_SECRET: SECRET, ELEMENTAL_OWNER_UPLOADS_WEBHOOK_URL: "" };
  getPresignedPutUrl.mockResolvedValue("https://upload.example/put");
});
afterAll(() => {
  process.env = env;
});

describe("upload links for problem owners", () => {
  it("gives a self-registered org no upload link until staff approve it", async () => {
    bucket([`elemental-owners/${SELF}/_org.json`]);
    expect(await call(POST, body(SELF))).toEqual({ status: 403, json: { error: UPLOADS_WAIT_FOR_APPROVAL } });
    expect(getPresignedPutUrl).not.toHaveBeenCalled();
  });

  it("opens uploads once staff approve the org", async () => {
    bucket([`elemental-owners/${SELF}/_org.json`, `elemental-owners/${SELF}/_approved.json`]);
    const res = await call(POST, body(SELF));
    expect(res.status).toBe(200);
    expect(res.json.uploadUrl).toBe("https://upload.example/put");
    expect(res.json.key).toMatch(new RegExp(`^elemental-owners/${SELF}/`));
  });

  it("lets an org the team invited by signed link upload as before", async () => {
    bucket([]);
    expect((await call(POST, body(INVITED))).status).toBe(200);
  });

  it("marks a portrait or logo in the key, and refuses a clip sent as a portrait", async () => {
    bucket([]);
    const photo = { fileName: "me.jpg", fileType: "image/jpeg", fileSize: 1000 };
    const portrait = await call(POST, { ...body(INVITED), ...photo, slot: "portrait" });
    expect(portrait.status).toBe(200);
    expect(portrait.json.key).toMatch(/_portrait-me\.jpg$/);
    expect((await call(POST, { ...body(INVITED), ...photo, slot: "logo" })).json.key).toMatch(/_logo-me\.jpg$/);
    // An unknown slot is just a file.
    expect((await call(POST, { ...body(INVITED), ...photo, slot: "../x" })).json.key).toMatch(/_me\.jpg$/);
    expect((await call(POST, { ...body(INVITED), slot: "portrait" })).status).toBe(400);
  });

  it("refuses a link that isn't signed, before looking at the bucket", async () => {
    expect((await call(POST, { ...body(INVITED), s: "forged" })).status).toBe(403);
    expect(headObject).not.toHaveBeenCalled();
  });

  it("answers an error rather than a link when the bucket can't say", async () => {
    headObject.mockRejectedValue(new Error("b2 down"));
    expect((await call(POST, body(INVITED))).status).toBe(500);
    expect(getPresignedPutUrl).not.toHaveBeenCalled();
  });
});

describe("the 'uploads done' ping", () => {
  it("refuses an org staff haven't approved", async () => {
    process.env.ELEMENTAL_OWNER_UPLOADS_WEBHOOK_URL = "https://discord.example/webhook";
    bucket([`elemental-owners/${SELF}/_org.json`]);
    const keys = [`elemental-owners/${SELF}/2026-12-01/1764500000000_ab12cd_clip.mov`];
    const { s, o, el } = body(SELF);
    expect(await call(DONE, { o, el, s, keys })).toEqual({ status: 403, json: { error: UPLOADS_WAIT_FOR_APPROVAL } });
  });
});
