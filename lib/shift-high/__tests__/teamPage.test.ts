import { firstName, initialOf, teamNow } from "../teamPage";
import type { Submission } from "../teams";

const answer = (over: Partial<Submission>): Submission => ({
  id: "a",
  teamId: "t",
  station: 1,
  whiteboardId: null,
  submittedBy: null,
  submittedAt: "2027-01-04T10:00:00Z",
  status: "pending",
  reviewedBy: null,
  reviewedAt: null,
  note: null,
  ...over,
});

describe("firstName", () => {
  it("keeps only the first name, since students are minors", () => {
    expect(firstName(" Ann  Example ")).toBe("Ann");
    expect(firstName(undefined)).toBe("สมาชิก");
  });
});

describe("initialOf", () => {
  it("skips Thai vowels written before the consonant", () => {
    expect(initialOf("เอ")).toBe("อ");
    expect(initialOf("ใบ")).toBe("บ");
    expect(initialOf("บี")).toBe("บ");
  });
  it("handles English and empty names", () => {
    expect(initialOf(" big")).toBe("B");
    expect(initialOf("  ")).toBe("");
  });
});

describe("teamNow", () => {
  it("asks a new team of one to invite first", () => {
    expect(teamNow({ station: 1 }, 1, []).state).toBe("alone");
    expect(teamNow({ station: 1 }, 2, []).state).toBe("working");
  });
  it("works one station ahead while the answer waits", () => {
    expect(teamNow({ station: 1 }, 1, [answer({})])).toMatchObject({ state: "waiting", target: 2 });
    expect(teamNow({ station: 12 }, 3, [answer({ station: 12 })])).toMatchObject({ state: "waiting", target: 12 });
  });
  it("puts a sent back answer first, even when a later station was sent after it", () => {
    const back = answer({ id: "b", station: 2, status: "returned", note: "x" });
    const ahead = answer({ id: "c", station: 3, submittedAt: "2027-01-05T10:00:00Z" });
    expect(teamNow({ station: 2 }, 3, [ahead, back])).toMatchObject({ state: "returned", target: 2, sentBack: { id: "b" } });
  });
  it("starts clean at the next station after a pass", () => {
    expect(teamNow({ station: 2 }, 3, [answer({ status: "approved" })])).toMatchObject({ state: "working", target: 2 });
  });
});
