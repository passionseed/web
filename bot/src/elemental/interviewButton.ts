import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

import { INTERVIEW } from "./copy/interview";
import { cid } from "./ids";

/**
 * The interview button's custom ids (features/interview.ts handles them).
 * el|ivopen carries no id: the team is the channel the button sits in, and
 * SQL re-checks the channel and the person on submit. So the button keeps
 * working after a restart and on pins posted before it existed.
 */
export const INTERVIEW_ACTIONS = {
  open: "ivopen",
  add: "ivadd",
  fix: "ivfix",
} as const;

export const INTERVIEW_OPEN_ID = cid(INTERVIEW_ACTIONS.open);

/** The row under the team board's pin: one button that opens the interview form. */
export function interviewRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(INTERVIEW_OPEN_ID)
      .setLabel(INTERVIEW.button)
      .setEmoji(INTERVIEW.buttonEmoji)
      .setStyle(ButtonStyle.Primary)
  );
}
