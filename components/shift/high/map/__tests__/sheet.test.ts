import { settle } from "../SkySheet";

const heights = { peek: 132, half: 422, full: 788 };

describe("where a released sheet settles", () => {
  it("shuts on a flick down, from any stop", () => {
    expect(settle("full", 700, 1.4, heights)).toBeNull();
    expect(settle("half", 380, 1.4, heights)).toBeNull();
    expect(settle("peek", 120, 1.4, heights)).toBeNull();
  });

  it("steps down one stop on a fast drag down: full, half, peek, shut", () => {
    expect(settle("full", 700, 0.7, heights)).toBe("half");
    expect(settle("half", 380, 0.7, heights)).toBe("peek");
    expect(settle("peek", 120, 0.7, heights)).toBeNull();
  });

  it("steps up one stop on a fast drag up, and stops at full", () => {
    expect(settle("peek", 180, -0.7, heights)).toBe("half");
    expect(settle("half", 470, -0.7, heights)).toBe("full");
    expect(settle("full", 780, -0.7, heights)).toBe("full");
  });

  it("settles a slow drag on the nearest stop, however many it passed", () => {
    expect(settle("full", 760, 0.1, heights)).toBe("full");
    expect(settle("full", 450, 0.1, heights)).toBe("half");
    expect(settle("full", 150, 0.1, heights)).toBe("peek");
    expect(settle("half", 600, -0.1, heights)).toBe("half");
  });

  it("shuts when dragged slowly well under the lowest stop", () => {
    expect(settle("peek", 60, 0.05, heights)).toBeNull();
    expect(settle("full", 40, 0.05, heights)).toBeNull();
  });
});
