import { resolveScoringJudge } from "../final-score-access";
import { signOwnerLink } from "../owner-link";
import { signOwnerToken } from "../owner-session";

jest.mock("../owner-confirm-store", () => ({ loadOwnerConfirm: jest.fn(async () => ({ roles: { judge: true } })) }));
jest.mock("../owner-judge-store", () => ({ loadJudge: jest.fn(async () => null) }));

const KEY = "current-key";
const LEGACY = "legacy-dev-key";

beforeEach(() => {
  process.env.ELEMENTAL_OWNER_LINK_SECRET = KEY;
  process.env.ELEMENTAL_OWNER_LINK_LEGACY_SECRET = LEGACY;
  delete process.env.ELEMENTAL_FINAL_JUDGES_ALL_TEAMS;
});

describe("resolveScoringJudge", () => {
  it("lets the signed link decide the element over an older cookie", async () => {
    const session = signOwnerToken("session", { org: "river-lab", element: "earth" }, Date.now() + 60_000, KEY);
    const link = { o: "river-lab", el: "water", s: signOwnerLink("river-lab", "water", KEY) };
    const access = await resolveScoringJudge({ session, link });
    expect(access).toMatchObject({ kind: "judge", judge: { judge: "org:river-lab", elements: ["water"] } });
  });

  it("refuses a link signed with the legacy dev key", async () => {
    const link = { o: "river-lab", el: "water", s: signOwnerLink("river-lab", "water", LEGACY) };
    expect(await resolveScoringJudge({ link })).toEqual({ kind: "signed-out" });
  });

  it("uses the cookie when there is no link", async () => {
    const session = signOwnerToken("session", { org: "river-lab", element: "earth" }, Date.now() + 60_000, KEY);
    expect(await resolveScoringJudge({ session })).toMatchObject({ kind: "judge", judge: { elements: ["earth"] } });
  });
});
