import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { buildCalendar } from "@/lib/hackathon/elemental/calendar";

describe("buildCalendar", () => {
  it("puts every fixed slot on its day, with who and where", () => {
    const days = buildCalendar(ELEMENTAL.schedule, []);
    expect(days.map((d) => d.date)).toEqual(["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-10", "2026-12-11", "2026-12-12"]);
    const opening = days[0].rows[0];
    expect(opening).toMatchObject({ time: "19:00", what: "ปฐมนิเทศ", where: "Google Meet" });
    expect(opening.who).toContain("ดร.อุดม");
    const pitch = days.find((d) => d.date === "2026-12-07")?.rows[0];
    expect(pitch).toMatchObject({ time: "19:00", who: "DooDee Future", where: "Discord" });
  });

  it("merges owner Q&As by Bangkok day and time", () => {
    // 10:00 UTC is 17:00 in Bangkok.
    const days = buildCalendar(ELEMENTAL.schedule, [{ name: "Test org", element: "air", startsAt: "2026-12-09T10:00:00.000Z", minutes: 60 }]);
    const wed = days.find((d) => d.date === "2026-12-09");
    expect(wed?.rows).toHaveLength(1);
    expect(wed?.rows[0]).toMatchObject({ kind: "qa", who: "Test org", where: "Google Meet" });
    expect(wed?.rows[0].time).toBe("17:00 ถึง 18:00");
    expect(wed?.rows[0].what).toContain("ลม");
  });

  it("sorts an evening Q&A after an earlier slot on the same day", () => {
    const days = buildCalendar(ELEMENTAL.schedule, [{ name: "Late", element: null, startsAt: "2026-12-05T13:00:00.000Z", minutes: 30 }]);
    const sat = days.find((d) => d.date === "2026-12-05");
    expect(sat?.rows.map((r) => r.time)).toEqual(["10:00", "19:00", "20:00 ถึง 20:30"]);
  });
});
