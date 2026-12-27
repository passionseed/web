import { teamRoomState, type TeamRoomMate } from "../team-room";

const GUILD = "800000000000000001";
const CHANNEL = "900000000000000001";
const mate = (name: string, inDiscord: boolean, you = false): TeamRoomMate => ({ name, inDiscord, you });

describe("teamRoomState", () => {
  test("you aren't in Discord: connect first", () => {
    const mates = [mate("มิว", false, true), mate("ต้น", true)];
    expect(teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: GUILD, mates })).toEqual({ state: "connect" });
    expect(teamRoomState({ islandStatus: null, channelId: null, guildId: GUILD, mates: [] })).toEqual({ state: "connect" });
  });

  test("you alone in Discord, no channel yet: opening (one student is enough), naming who isn't in", () => {
    const mates = [mate("มิว", true, true), mate("ต้น", false), mate("ฝน", false)];
    expect(teamRoomState({ islandStatus: "channel_pending", channelId: null, guildId: GUILD, mates })).toEqual({ state: "opening", waitingFor: ["ต้น", "ฝน"] });
  });

  test("active with a channel: a link to it", () => {
    const mates = [mate("มิว", true, true), mate("ต้น", true)];
    expect(teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: GUILD, mates })).toEqual({
      state: "open",
      url: `https://discord.com/channels/${GUILD}/${CHANNEL}`,
      waitingFor: [],
    });
    expect(teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: null, mates })).toEqual({ state: "open", url: null, waitingFor: [] });
  });

  test("a solo team in Discord gets its room too", () => {
    const room = teamRoomState({ islandStatus: "active", channelId: CHANNEL, guildId: GUILD, mates: [mate("มิว", true, true)] });
    expect(room.state).toBe("open");
  });
});
