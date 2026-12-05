/**
 * @jest-environment node
 */
import { COMMON } from "../copy/common";
import { INTERVIEW } from "../copy/interview";
import { TESTER } from "../copy/tester";
import { interviewButtonOn, parseElementalEnv, parseInterviewButton } from "../env";
import { feature } from "../features/interview";
import { INTERVIEW_ACTIONS } from "../interviewButton";

// Fixture ids only: no real guild, user or channel.
const REAL = "800000000000000001";
const DRY = "800000000000000002";
const CHANNEL = "400000000000000001";
const IDS = `elemental-2026:${REAL},elemental-dryrun:${DRY}`;

describe("per-server switch (ELEMENTAL_INTERVIEW_BUTTON)", () => {
  it("takes edition keys, ids, on and off", () => {
    expect(parseInterviewButton("elemental-dryrun", IDS)).toEqual({ interviewButton: [DRY] });
    expect(parseInterviewButton(" Elemental-Dryrun , elemental-2026", IDS).interviewButton?.sort()).toEqual([REAL, DRY].sort());
    expect(parseInterviewButton(DRY, IDS)).toEqual({ interviewButton: [DRY] });
    expect(parseInterviewButton("on", IDS).interviewButton?.sort()).toEqual([REAL, DRY].sort());
    expect(parseInterviewButton("off", IDS)).toEqual({});
    expect(parseInterviewButton("", IDS)).toEqual({});
    expect(parseInterviewButton(undefined, IDS)).toEqual({});
  });

  it("skips an unknown key without turning elemental off, and never logs it", () => {
    const log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(parseInterviewButton("elemental-typo", IDS)).toEqual({});
    expect(parseInterviewButton("elemental-typo,elemental-dryrun", IDS)).toEqual({ interviewButton: [DRY] });
    expect(log.mock.calls.join(" ")).not.toContain("elemental-typo");
    log.mockRestore();
  });

  it("reads through parseElementalEnv", () => {
    const env = parseElementalEnv({
      ELEMENTAL_GUILD_IDS: IDS,
      ELEMENTAL_DATABASE_URL: "postgresql://elemental_bot.ref:pw@pooler.example:5432/postgres",
      ELEMENTAL_INTERVIEW_BUTTON: "elemental-dryrun",
    });
    expect(interviewButtonOn(env, DRY)).toBe(true);
    expect(interviewButtonOn(env, REAL)).toBe(false);
    expect(interviewButtonOn({}, DRY)).toBe(false);
  });

  function click(guildId: string, on: string[]) {
    const replies: { content?: string }[] = [];
    const push = async (p: { content?: string }) => void replies.push(p);
    const i = {
      deferred: false,
      replied: false,
      isModalSubmit: () => true,
      fields: { getTextInputValue: () => "" },
      showModal: jest.fn(),
      reply: jest.fn(push),
      editReply: jest.fn(push),
      followUp: jest.fn(push),
    };
    const ctx = { rt: { env: { interviewButton: on } }, api: { call: jest.fn() }, guildId, userId: "200000000000000001", channelId: CHANNEL, memberRoleIds: [], settings: {} };
    return { i, ctx, replies };
  }

  it("refuses the form and the submit in a server where it is off, before any call", async () => {
    const off = click(REAL, [DRY]);
    await feature.actions![INTERVIEW_ACTIONS.add].run(off.i as never, off.ctx as never, []);
    expect(off.replies.map((r) => r.content)).toEqual([COMMON.notAvailable]);
    expect(off.ctx.api.call).not.toHaveBeenCalled();
    await feature.actions![INTERVIEW_ACTIONS.open].run({ ...off.i, isModalSubmit: () => false } as never, off.ctx as never, []);
    expect(off.i.showModal).not.toHaveBeenCalled();

    const on = click(DRY, [DRY]);
    await feature.actions![INTERVIEW_ACTIONS.add].run(on.i as never, on.ctx as never, []);
    expect(on.replies[0].content).toBe(TESTER.missing(INTERVIEW.fieldNames.who));
  });
});
