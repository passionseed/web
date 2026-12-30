import { answersTo } from "../talk";

const heard = ["a", "b", "c", "d", "e"];

it("answers question by question, two for the last when both can be written down", () => {
  expect(answersTo(["1", "2", "3"], heard, "1")).toEqual(["a"]);
  expect(answersTo(["1", "2", "3"], heard, "3")).toEqual(["c", "d"]);
  expect(answersTo(["1", "2", "3", "4"], heard, "4")).toEqual(["d"]);
  expect(answersTo(["1", "2", "3"], heard, "?")).toEqual([]);
});
