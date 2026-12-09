/** @jest-environment node */

import { GET as DUE } from "./route";
import { POST as SEND } from "../[id]/send/route";
import { POST as RESULT } from "../[id]/result/route";

jest.mock("server-only", () => ({}));

const mockDue = jest.fn(async () => [{ letterId: "l1", version: 1, discordUserId: "111111111111111111" }]);
const mockClaim = jest.fn(async () => true);
const mockPdf = jest.fn(async () => Buffer.from("%PDF-1.7 test"));
const mockMark = jest.fn(async () => undefined);
jest.mock("@/lib/supabase/elemental-demo-day-letters", () => ({
  lettersDueForBot: () => mockDue(),
  claimLetterSend: (...a: unknown[]) => mockClaim(...(a as [])),
  letterPdfById: (...a: unknown[]) => mockPdf(...(a as [])),
  markLetterSent: (...a: unknown[]) => mockMark(...(a as [])),
}));

const ID = "11111111-1111-4111-8111-111111111111";
const req = (secret: string | null, body?: unknown) =>
  new Request("http://x", { method: body ? "POST" : "GET", headers: secret ? { "x-elemental-qa-secret": secret, "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
const ctx = (id = ID) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  jest.clearAllMocks();
  process.env.ELEMENTAL_QA_SECRET = "bot-secret";
});

describe("the bot's letter endpoints", () => {
  it("refuse anyone without the bot's secret, and never read", async () => {
    expect((await DUE(req(null) as never)).status).toBe(401);
    expect((await DUE(req("wrong") as never)).status).toBe(401);
    expect((await SEND(req("wrong", { version: 1 }) as never, ctx())).status).toBe(401);
    expect((await RESULT(req(null, { version: 1, outcome: "sent" }) as never, ctx())).status).toBe(401);
    expect(mockDue).not.toHaveBeenCalled();
    expect(mockClaim).not.toHaveBeenCalled();
  });

  it("answer 503 when the web has no secret set", async () => {
    delete process.env.ELEMENTAL_QA_SECRET;
    expect((await DUE(req("bot-secret") as never)).status).toBe(503);
  });

  it("list due letters for the bot", async () => {
    const res = await DUE(req("bot-secret") as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ letters: [{ letterId: "l1", version: 1, discordUserId: "111111111111111111" }] });
  });

  it("hand over the PDF only to the sender that claimed this version", async () => {
    const ok = await SEND(req("bot-secret", { version: 1 }) as never, ctx());
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Content-Type")).toBe("application/pdf");
    expect(mockPdf).toHaveBeenCalledWith(ID, 1);
    mockClaim.mockResolvedValueOnce(false);
    expect((await SEND(req("bot-secret", { version: 1 }) as never, ctx())).status).toBe(409);
    expect((await SEND(req("bot-secret", { version: 1 }) as never, ctx("nope"))).status).toBe(400);
  });

  it("record the outcome, and only known outcomes", async () => {
    expect((await RESULT(req("bot-secret", { version: 1, outcome: "sent" }) as never, ctx())).status).toBe(200);
    expect(mockMark).toHaveBeenCalledWith(ID, 1, "sent");
    expect((await RESULT(req("bot-secret", { version: 1, outcome: "deleted" }) as never, ctx())).status).toBe(400);
  });

  it("answers 409 when the letter changed after the claim", async () => {
    mockPdf.mockResolvedValueOnce(null as never);
    expect((await SEND(req("bot-secret", { version: 1 }) as never, ctx())).status).toBe(409);
  });
});
