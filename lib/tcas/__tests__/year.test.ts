import { gradeOn, isGrade, knownTcasYear, savedTcasYear, SCHOOL_YEAR_STARTS, tcasYearFor } from "@/lib/tcas/year";

const TODAY = "2027-01-02";

test("each grade saves its TCAS year, and อื่นๆ is saved as an answer", () => {
  expect(tcasYearFor("m6", TODAY)).toBe(70);
  expect(tcasYearFor("m5", TODAY)).toBe(71);
  expect(tcasYearFor("m4", TODAY)).toBe(72);
  expect(tcasYearFor("other", TODAY)).toBe("other");
});

test("the new year changes nothing; the school year does, on 16 May", () => {
  expect(SCHOOL_YEAR_STARTS).toBe("05-16");
  expect(tcasYearFor("m6", "2026-12-31")).toBe(70);
  expect(tcasYearFor("m6", "2027-05-15")).toBe(70);
  expect(tcasYearFor("m6", "2027-05-16")).toBe(71);
});

test("a saved year moves up a grade by itself", () => {
  expect(gradeOn(71, "2027-05-15")).toBe("m5");
  expect(gradeOn(71, "2027-05-16")).toBe("m6");
  expect(gradeOn(72, "2027-05-16")).toBe("m5");
  // Out of school.
  expect(gradeOn(70, "2027-05-15")).toBe("m6");
  expect(gradeOn(70, "2027-05-16")).toBeNull();
  expect(gradeOn("other", TODAY)).toBe("other");
});

test("never asked, อื่นๆ and nonsense are told apart", () => {
  expect(savedTcasYear(undefined)).toBeNull();
  expect(savedTcasYear({})).toBeNull();
  expect(savedTcasYear({ tcas_year: "other" })).toBe("other");
  expect(savedTcasYear({ tcas_year: 71 })).toBe(71);
  for (const odd of ["71", 7, 2570, 70.5, null, {}, NaN]) expect(savedTcasYear({ tcas_year: odd })).toBeNull();
  expect(isGrade("m3")).toBe(false);
  expect(isGrade(undefined)).toBe(false);
});

describe("from a SHIFT application", () => {
  test("it is read with the day it was sent, not today", () => {
    // ม.5 in October 2026 is TCAS71, and still is a school year later.
    expect(knownTcasYear({}, [{ grade: "m5", createdAt: "2026-10-01T10:00:00+07:00" }])).toBe(71);
    // ม.5 in a previous school year is in ม.6 now.
    const year = knownTcasYear({}, [{ grade: "m5", createdAt: "2026-04-01T10:00:00+07:00" }]);
    expect(year).toBe(70);
    expect(gradeOn(year!, TODAY)).toBe("m6");
  });

  test("the day is Bangkok's: 15 May 17:30 UTC is already 16 May", () => {
    expect(knownTcasYear({}, [{ grade: "m6", createdAt: "2026-05-15T16:30:00Z" }])).toBe(69);
    expect(knownTcasYear({}, [{ grade: "m6", createdAt: "2026-05-15T17:30:00Z" }])).toBe(70);
  });

  test("their own choice always wins, อื่นๆ included; then the newest application", () => {
    const applied = [
      { grade: "m6", createdAt: "2026-12-01T10:00:00+07:00" },
      { grade: "m4", createdAt: "2026-12-20T10:00:00+07:00" },
      { grade: null, createdAt: "2026-12-30T10:00:00+07:00" },
    ];
    expect(knownTcasYear({}, applied)).toBe(72);
    expect(knownTcasYear({ tcas_year: 71 }, applied)).toBe(71);
    expect(knownTcasYear({ tcas_year: "other" }, applied)).toBe("other");
    expect(knownTcasYear({}, [])).toBeNull();
    expect(knownTcasYear({}, [{ grade: "other", createdAt: "2026-12-01T10:00:00+07:00" }])).toBe("other");
  });
});
