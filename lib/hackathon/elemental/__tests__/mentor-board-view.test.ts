import { BOARD_VIEW_MAX_ELEMENTS, boardSnapshot, mentorBoardImageUrl } from "../mentor-board-view";

describe("the board a booked mentor sees", () => {
  test("drops deleted and broken elements, and who made each piece", () => {
    const out = boardSnapshot([
      { id: "a", type: "text", text: "ปัญหา", customData: { updatedBy: "user-1", author: "user-2" } },
      { id: "b", type: "rectangle", isDeleted: true },
      { type: "text" },
      null,
      "x",
      { id: "c", type: "image", fileId: "f1", customData: null },
    ]);
    expect(out).toEqual([
      { id: "a", type: "text", text: "ปัญหา" },
      { id: "c", type: "image", fileId: "f1" },
    ]);
    expect(JSON.stringify(out)).not.toContain("user-");
  });

  test("something that is not a list is an empty board, and a huge board is capped", () => {
    expect(boardSnapshot(null)).toEqual([]);
    expect(boardSnapshot({})).toEqual([]);
    const many = Array.from({ length: BOARD_VIEW_MAX_ELEMENTS + 10 }, (_, i) => ({ id: `e${i}`, type: "text" }));
    expect(boardSnapshot(many)).toHaveLength(BOARD_VIEW_MAX_ELEMENTS);
  });

  test("images are fetched through the booking, never by board id", () => {
    expect(mentorBoardImageUrl("b1", "f1")).toBe("/api/hackathon/mentor/team-board/b1/files/f1");
  });
});
