import { teamRoomState, type TeamRoomMate } from "../team-room";

const GUILD = "800000000000000001";
const CHANNEL = "900000000000000001";
const mate = (name: string, inDiscord: boolean, you = false): TeamRoomMate => ({ name, inDiscord, you });

describe("teamRoomState", () => {
  test("alone on the team: no room until someone joins", () => {
    expect(teamRoomState({ islandStatus: "channel_pending", channelId: null, guildId: GUILD, mates: [mate("มิว", true, true)] })).toEqual({ state: "alone" });
    expect(teamRoomState({ islandStatus: null, channelId: null, guildId: GUILD, mates: [] })).toEqual({ state: "alone" });
  });

  test("one in Discord: waiting, naming the teammates who still have to connect (never you)", () => {
    const room = teamRoomState({
      islandStatus: "channel_pending",
      channelId: null,
      guildId: GUILD,
      mates: [mate("มิว", true, true), mate("ต้น", false), mate("ฝน", false)],
    });
    expect(room).toEqual({ state: "waiting", inDiscord: 1, waitingFor: ["ต้น", "ฝน"], youInDiscord: true });
  });

  test("you are the one missing: waiting says so", () => {
    const room = teamRoomState({ islandStatus: null, channelId: null, guildId: GUILD, mates: [mate("มิว", false, true), mate("ต้น", true)] });
    expect(room).toEqual({ state: "waiting", inDiscord: 1, waitingFor: [], youInDiscord: false });
  });

  test("two in Discord but no channel yet: opening", () => {
    const mates = [mate("มิว", true, true), mate("ต้น", true)];
    expect(teamRoomState({ islandStatus: "channel_pending", channelId: null, guildId: GUILD, mates })).toEqual({ state: "opening" });
    expect(teamRoomState({ islandStatus: null, channelId: null, guildId: GUILD, mates })).toEqual({ state: "opening" });
  });

  test("active with a channel: a link to it", () => {
    const mates = [mate("มิว", true, true), mate("ต้น", true)];
    expect(teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: GUILD, mates })).toEqual({
      state: "open",
      url: `https://discord.com/channels/${GUILD}/${CHANNEL}`,
    });
    expect(teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: null, mates })).toEqual({ state: "open", url: null });
  });

  test("an active room left with one student in Discord is locked by the bot: waiting, not open", () => {
    const room = teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: GUILD, mates: [mate("มิว", true, true), mate("ต้น", false)] });
    expect(room.state).toBe("waiting");
  });
});
