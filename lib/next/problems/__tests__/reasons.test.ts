import { makerGuide } from "../guide";
import { decideWhy, sketchWhy } from "../reasons";

const sheet = { ...makerGuide({ kindId: "wrong-table" }).tool, paper: true };

describe("why an idea or a thing doesn't work", () => {
  it("never talks about pressing when it's a sheet of paper", () => {
    for (const reason of [...sketchWhy("paper"), ...decideWhy("fix", sheet)]) expect(reason.text).not.toContain("กด");
  });

  it("never talks about paper when it's a screen", () => {
    for (const reason of [...sketchWhy("screen"), ...decideWhy("fix")]) expect(reason.text).not.toContain("กระดาษ");
  });
});
