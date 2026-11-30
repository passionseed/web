import {
  ALL_CELLS,
  availabilityToCells,
  bookingTimeLabel,
  cellsToAvailability,
  checkMentorCells,
  mentorCellsSummary,
  mondayFirstDay,
  ownerMentorEmailInUseMessage,
  ownerMentorTimesMessage,
} from "../owner-mentor";
import { openMentorSlots } from "../../mentor-slots";

describe("checkMentorCells", () => {
  it("accepts whole hours from 09:00 to 21:00 on 6 to 9 Dec, deduped and in grid order", () => {
    const r = checkMentorCells(["2026-12-09T20", "2026-12-06T09", "2026-12-06T09"]);
    expect(r).toEqual({ ok: true, cells: ["2026-12-06T09", "2026-12-09T20"] });
    expect(checkMentorCells([])).toEqual({ ok: true, cells: [] });
    expect(ALL_CELLS).toHaveLength(4 * 12);
  });

  it("refuses any other day, hour or shape", () => {
    for (const bad of ["2026-12-05T10", "2026-12-10T10", "2026-12-13T10", "2026-12-06T08", "2026-12-06T21", "2026-12-06T9", "2026-12-06T09:30", "x"]) {
      expect(checkMentorCells([bad])).toMatchObject({ ok: false });
    }
    expect(checkMentorCells("2026-12-06T09")).toMatchObject({ ok: false });
    expect(checkMentorCells([42])).toMatchObject({ ok: false });
    expect(checkMentorCells(Array(200).fill("2026-12-06T09"))).toMatchObject({ ok: false });
  });
});

describe("cells and weekly rows", () => {
  it("maps the four dates to four different weekdays (0 = Monday)", () => {
    expect(["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"].map(mondayFirstDay)).toEqual([6, 0, 1, 2]);
  });

  it("stores two 30-minute starts per hour and reads them back", () => {
    const rows = cellsToAvailability(["2026-12-06T09", "2026-12-08T14"]);
    expect(rows).toEqual([
      { day_of_week: 6, hour: 9, minute: 0 },
      { day_of_week: 6, hour: 9, minute: 30 },
      { day_of_week: 1, hour: 14, minute: 0 },
      { day_of_week: 1, hour: 14, minute: 30 },
    ]);
    expect(availabilityToCells(rows)).toEqual(["2026-12-06T09", "2026-12-08T14"]);
    // Rows outside the grid (an older weekly schedule) don't show as picked cells.
    expect(availabilityToCells([{ day_of_week: 3, hour: 9 }, { day_of_week: 0, hour: 22 }])).toEqual([]);
  });

  it("summarises and labels in Thai", () => {
    expect(mentorCellsSummary([])).toBe("ยังไม่ได้เลือกเวลา");
    expect(mentorCellsSummary(["2026-12-06T09", "2026-12-06T10", "2026-12-07T09"])).toBe("เลือกแล้ว 3 ชั่วโมง ใน 2 วัน");
    expect(bookingTimeLabel("2026-12-08T07:30:00.000Z")).toBe("อ. 8 ธ.ค. 14:30");
  });
});

describe("student booking stays on 6 to 9 Dec", () => {
  const rows = cellsToAvailability(["2026-12-06T09", "2026-12-07T10", "2026-12-08T11", "2026-12-09T12"]);
  const ownerDates = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"];

  it("offers the owner's hours on their dates only", () => {
    const slots = openMentorSlots({ availability: rows, booked: [], now: new Date("2026-12-01T00:00:00Z"), dates: ownerDates });
    expect(slots).toEqual([
      "2026-12-06T02:00:00.000Z",
      "2026-12-06T02:30:00.000Z",
      "2026-12-07T03:00:00.000Z",
      "2026-12-07T03:30:00.000Z",
      "2026-12-08T04:00:00.000Z",
      "2026-12-08T04:30:00.000Z",
      "2026-12-09T05:00:00.000Z",
      "2026-12-09T05:30:00.000Z",
    ]);
  });

  it("would repeat the same weekly rows into other weeks without the date limit", () => {
    const fourteen = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));
    const slots = openMentorSlots({ availability: rows, booked: [], now: new Date("2026-11-30T17:00:00Z"), dates: fourteen });
    // Tue 1, Wed 2, Sun 13 and Mon 14 Dec also match the weekdays: that's what the owner dates prevent.
    expect(slots.some((s) => s.startsWith("2026-12-01") || s.startsWith("2026-12-02") || s.startsWith("2026-12-14"))).toBe(true);
  });
});

describe("ownerMentorTimesMessage", () => {
  it("says hours per day and whether students can book yet", () => {
    const base = { org: "living-river-k3f9q", element: "water", adminUrl: "https://x/admin/hackathon/owners" };
    expect(ownerMentorTimesMessage({ ...base, cells: ["2026-12-06T09", "2026-12-06T10", "2026-12-08T14"], approved: false })).toBe(
      "🗓️ **living-river-k3f9q** (water) saved mentor times: 6 Dec 2h, 8 Dec 1h · needs approval: https://x/admin/hackathon/owners"
    );
    expect(ownerMentorTimesMessage({ ...base, cells: ["2026-12-09T20"], approved: true })).toBe(
      "🗓️ **living-river-k3f9q** (water) saved mentor times: 9 Dec 1h · approved ✓ students can book"
    );
    expect(ownerMentorTimesMessage({ ...base, element: null, cells: [], approved: true })).toBe("🗓️ **living-river-k3f9q** cleared their mentor times");
  });
});

describe("ownerMentorEmailInUseMessage", () => {
  it("names the org for the team without the email", () => {
    const message = ownerMentorEmailInUseMessage({ org: "test-org", element: "water", adminUrl: "https://example.test/admin" });
    expect(message).toContain("**test-org** (water)");
    expect(message).toContain("https://example.test/admin");
    expect(message).not.toMatch(/@/);
  });
});
