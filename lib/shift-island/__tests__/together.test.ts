import { togetherFrom } from "../together";

describe("togetherFrom", () => {
  it("reads the totals and the live flag", () => {
    expect(togetherFrom({ today_minutes: 15, team_minutes: 40, live: true })).toEqual({ todayMinutes: 15, teamMinutes: 40, live: true });
  });

  it("never shows the team below the viewer's own minutes, nor more than a day", () => {
    expect(togetherFrom({ today_minutes: 20, team_minutes: 5, live: false })?.teamMinutes).toBe(20);
    expect(togetherFrom({ today_minutes: 9000, team_minutes: 9000, live: false })).toEqual({ todayMinutes: 1440, teamMinutes: 1440, live: false });
  });

  it("is null for anything else", () => {
    for (const bad of [null, [], {}, { today_minutes: "5", team_minutes: 5, live: false }, { today_minutes: 5, team_minutes: -1, live: false }, { today_minutes: 5, team_minutes: 5 }]) {
      expect(togetherFrom(bad)).toBeNull();
    }
  });
});
