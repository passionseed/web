import { REPORT_NOTE_MAX, cleanReportNote, reportTarget, staffReportLine } from "@/lib/hackathon/elemental/member-report";

const roster = [
  { registrationId: "reg-a", name: "มิว" },
  { registrationId: "reg-b", name: "ต้น" },
  { registrationId: "reg-c", name: "ฝน" },
];
const reporter = { id: "reg-a", status: "paid", teamId: "team-1" };

describe("reportTarget", () => {
  it("finds the teammate at that place while it still shows that name", () => {
    expect(reportTarget(reporter, roster, { index: 1, name: "ต้น" })).toEqual({ ok: true, target: roster[1] });
    expect(reportTarget(reporter, roster, { index: 2, name: " ฝน " })).toEqual({ ok: true, target: roster[2] });
  });

  it("refuses when the team changed under the page, or the place is out of range", () => {
    expect(reportTarget(reporter, roster, { index: 1, name: "ฝน" })).toEqual({ ok: false, error: "teammate_not_found" });
    expect(reportTarget(reporter, roster, { index: 7, name: "ต้น" })).toEqual({ ok: false, error: "teammate_not_found" });
    expect(reportTarget(reporter, roster, { index: 0.5, name: "ต้น" })).toEqual({ ok: false, error: "teammate_not_found" });
  });

  it("never lets a sign-up report itself", () => {
    expect(reportTarget(reporter, roster, { index: 0, name: "มิว" })).toEqual({ ok: false, error: "teammate_not_found" });
  });

  it("needs a sign-up that is on a team and not cancelled", () => {
    expect(reportTarget({ ...reporter, teamId: null }, roster, { index: 1, name: "ต้น" })).toEqual({ ok: false, error: "not_in_team" });
    expect(reportTarget({ ...reporter, status: "cancelled" }, roster, { index: 1, name: "ต้น" })).toEqual({ ok: false, error: "cancelled" });
  });
});

describe("cleanReportNote", () => {
  it("trims, squeezes blank lines and treats empty as no note", () => {
    expect(cleanReportNote("  เขาไม่ตอบ\r\n\r\n\r\n\r\nเลย  ")).toBe("เขาไม่ตอบ\n\nเลย");
    expect(cleanReportNote("   ")).toBeNull();
    expect(cleanReportNote(undefined)).toBeNull();
  });

  it("counts characters, not UTF-16 units, against the limit", () => {
    expect(cleanReportNote("ก".repeat(REPORT_NOTE_MAX))).toHaveLength(REPORT_NOTE_MAX);
    expect(cleanReportNote("ก".repeat(REPORT_NOTE_MAX + 1))).toBe("too_long");
    expect(cleanReportNote("😀".repeat(REPORT_NOTE_MAX))).not.toBe("too_long");
  });
});

describe("staffReportLine", () => {
  const base = { pings: "<@&1> <@&2>", teamName: "Rain Catcher", plot: "07", element: "water", reason: "not_working" as const, adminUrl: "https://passionseed.org/admin/hackathon/elemental/teams#reports" };

  it("names the team, plot, reason and the admin page, with the pings first", () => {
    const line = staffReportLine(base);
    expect(line.split("\n")[0]).toBe("<@&1> <@&2> 🚩 นักเรียนแจ้งเรื่องเพื่อนในทีม **Rain Catcher** (water · plot 07)");
    expect(line).toContain("ไม่ช่วยงาน หรือติดต่อไม่ได้");
    expect(line).toContain(base.adminUrl);
  });

  it("escapes markdown in the team name and keeps it on one line", () => {
    const line = staffReportLine({ ...base, teamName: "**bold**\n_x_", plot: null, element: null });
    expect(line.split("\n")[0]).toBe("<@&1> <@&2> 🚩 นักเรียนแจ้งเรื่องเพื่อนในทีม **\\*\\*bold\\*\\* \\_x\\_**");
  });

  it("works without pings", () => {
    expect(staffReportLine({ ...base, pings: "" }).startsWith("🚩")).toBe(true);
  });
});
