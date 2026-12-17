import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, type ButtonInteraction } from "discord.js";

import { VOICE_NOTICE, VOICE_NOTICE_URL, VOICE_NOTICE_VERSION, voiceNoticeDiscordText } from "../../../../lib/elemental/voice/notice";
import { say, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalRuntime } from "../context";
import { COMMON } from "../copy/common";
import { cid, parseCid } from "../ids";

/**
 * The voice-log notice with "ตกลง" / "ไม่ตกลง" buttons (HAC-117).
 *
 * - Posted once per edition, in the server's news channel, only when the bot
 *   starts with ELEMENTAL_VOICE_NOTICE_POST=<edition key> (unset: never). The
 *   database claims the post before sending and records it after, so restarts
 *   and redeploys never post it twice. No slash command: one way to post.
 * - The buttons carry no state (el|vcok, el|vcno), so they keep working after a
 *   restart: the registry routes them by action, and SQL keeps the choice.
 * - A click answers only the person who clicked (ephemeral). Anyone in the
 *   server may answer, staff and mentors too.
 * - elemental_bot_voice_consent_set stores one current choice per person with
 *   the notice version, keeps the history, and on "not_ok" deletes their voice
 *   rows. The voice log (features/voicelog.ts) writes nothing for anyone
 *   without a current "ok"; SQL enforces it.
 */

export const ACTIONS = { ok: "vcok", notOk: "vcno" } as const;
export const CONSENT_FN = "elemental_bot_voice_consent_set";
export const NOTICE_FNS = {
  claim: "elemental_bot_voice_notice_claim",
  posted: "elemental_bot_voice_notice_posted",
  release: "elemental_bot_voice_notice_release",
} as const;
/** After start: long enough for the gateway and the guild cache. */
export const FIRST_TRY_MS = 15_000;
export const RETRY_MS = 60_000;
export const MAX_TRIES = 10;

/** ELEMENTAL_VOICE_NOTICE_POST=<edition key>: the edition whose server gets the post. Unset: nothing is posted. */
export function noticePostEdition(env: NodeJS.ProcessEnv = process.env): string | null {
  const v = env.ELEMENTAL_VOICE_NOTICE_POST?.trim();
  return v ? v : null;
}

/**
 * The post: the notice text, the two choice buttons, and a link to the full
 * page. In #news the buttons carry nothing (the server is the interaction's);
 * in a DM there is no server, so dmGuildId rides in the id (el|vcok|<guild>).
 */
export function voiceNoticeMessage(dmGuildId?: string) {
  const id = (action: string) => (dmGuildId ? cid(action, dmGuildId) : cid(action));
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(id(ACTIONS.ok)).setLabel(VOICE_NOTICE.discord.ok).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(id(ACTIONS.notOk)).setLabel(VOICE_NOTICE.discord.notOk).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setURL(VOICE_NOTICE_URL).setLabel(VOICE_NOTICE.discord.readButton).setStyle(ButtonStyle.Link),
  );
  const content = voiceNoticeDiscordText(dmGuildId ? VOICE_NOTICE.discord.dmIntro : undefined);
  return { content, components: [row.toJSON()], allowedMentions: { parse: [] as never[] } };
}

/**
 * A button pressed in a DM (index.ts routes DMs here only): el|vcok|<guild> or
 * el|vcno|<guild>, for a configured server only. Saves the choice exactly as
 * the #news buttons do and answers only the presser. false: not ours.
 */
export async function handleDmChoice(
  rt: Pick<ElementalRuntime, "api" | "env">,
  i: Pick<ButtonInteraction, "customId" | "user" | "deferReply" | "editReply">,
): Promise<boolean> {
  const parsed = parseCid(i.customId);
  const choice = parsed?.action === ACTIONS.ok ? "ok" : parsed?.action === ACTIONS.notOk ? "not_ok" : null;
  const guildId = parsed?.args[0];
  if (!choice || !guildId || !rt.env.guildIds.includes(guildId)) return false;
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    await rt.api.call(CONSENT_FN, guildId, i.user.id, choice, VOICE_NOTICE_VERSION);
    await i.editReply({ content: choice === "ok" ? VOICE_NOTICE.discord.savedOk : VOICE_NOTICE.discord.savedNotOk });
  } catch {
    await i.editReply({ content: COMMON.busy }).catch(() => undefined);
  }
  return true;
}

export type NoticeMessage = ReturnType<typeof voiceNoticeMessage>;

export interface NoticePorts {
  claim(guildId: string): Promise<string>;
  posted(guildId: string, channelId: string, messageId: string): Promise<unknown>;
  release(guildId: string): Promise<unknown>;
  /** Sends to a channel; null when the channel can't be found or written to. */
  send(channelId: string, message: NoticeMessage): Promise<{ messageId: string; channelName: string | null } | null>;
}

export type PostResult = "posted" | "already" | "busy" | "no_channel" | "failed";

function code(error: unknown): string {
  const e = error as { code?: unknown; name?: string } | null;
  return String(e?.code ?? e?.name ?? "error");
}

/**
 * Posts the notice in the news channel once per edition: claim, send, record.
 * A failed send releases the claim so the next start tries again; a recorded
 * post is never repeated. Logs one line, a channel name at most, never an id.
 */
export async function postNoticeOnce(ports: NoticePorts, guildId: string, newsChannelId: string | null | undefined): Promise<PostResult> {
  if (!newsChannelId) {
    console.warn("[elemental] voice notice NOT posted: this server has no news channel in its settings (channel_ids.news)");
    return "no_channel";
  }
  const claim = await ports.claim(guildId);
  if (claim === "posted") return "already";
  if (claim !== "go") return "busy";
  let sent: Awaited<ReturnType<NoticePorts["send"]>> = null;
  let threw = false;
  try {
    sent = await ports.send(newsChannelId, voiceNoticeMessage());
  } catch (error) {
    threw = true;
    console.warn(`[elemental] voice notice NOT posted: send failed (${code(error)})`);
  }
  if (!sent) {
    if (!threw) console.warn("[elemental] voice notice NOT posted: the news channel could not be found or written to");
    await ports.release(guildId).catch(() => undefined);
    return threw ? "failed" : "no_channel";
  }
  await ports.posted(guildId, newsChannelId, sent.messageId);
  console.log(`[elemental] voice notice posted in #${sent.channelName ?? "news"}`);
  return "posted";
}

function noticePorts(rt: ElementalRuntime): NoticePorts {
  return {
    claim: (g) => rt.api.call<string>(NOTICE_FNS.claim, g, VOICE_NOTICE_VERSION),
    posted: (g, c, m) => rt.api.call(NOTICE_FNS.posted, g, c, m),
    release: (g) => rt.api.call(NOTICE_FNS.release, g),
    async send(channelId, message) {
      const channel = (await rt.client.channels.fetch(channelId).catch(() => null)) as
        | { name?: string; send?: (m: NoticeMessage) => Promise<{ id: string }> }
        | null;
      if (!channel || typeof channel.send !== "function") return null;
      const sent = await channel.send(message);
      return { messageId: sent.id, channelName: channel.name ?? null };
    },
  };
}

/** One click: saves the choice for the person who clicked and tells only them. */
export function answer(choice: "ok" | "not_ok") {
  return async (i: ComponentOrModal, ctx: ElCtx): Promise<void> => {
    await ctx.api.call(CONSENT_FN, ctx.guildId, ctx.userId, choice, VOICE_NOTICE_VERSION);
    await say(i, choice === "ok" ? VOICE_NOTICE.discord.savedOk : VOICE_NOTICE.discord.savedNotOk);
  };
}

export const feature: ElementalFeature = {
  name: "voiceconsent",
  actions: {
    [ACTIONS.ok]: { ack: "ephemeral", run: answer("ok") },
    [ACTIONS.notOk]: { ack: "ephemeral", run: answer("not_ok") },
  },
  start(rt) {
    const edition = noticePostEdition();
    if (!edition || typeof rt.client?.channels?.fetch !== "function") return;
    const ports = noticePorts(rt);
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const attempt = async () => {
      tries += 1;
      let again = false;
      try {
        if (!rt.connected()) again = true;
        else {
          let matched = false;
          for (const guildId of rt.env.guildIds) {
            const settings = await rt.settings.get(guildId);
            // Only the server whose edition the flag names: never the rehearsal by mistake.
            if (settings?.edition !== edition) continue;
            matched = true;
            const result = await postNoticeOnce(ports, guildId, settings.channels.news);
            if (result === "busy" || result === "failed") again = true;
          }
          if (!matched) console.warn(`[elemental] voice notice NOT posted: no server here runs edition ${edition}`);
        }
      } catch (error) {
        console.warn(`[elemental] voice notice NOT posted yet (${code(error)})`);
        again = true;
      }
      if (again && !stopped && tries < MAX_TRIES) {
        timer = setTimeout(() => void attempt(), RETRY_MS);
        timer.unref?.();
      }
    };
    timer = setTimeout(() => void attempt(), FIRST_TRY_MS);
    timer.unref?.();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  },
};
