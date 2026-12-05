import { NEUTRAL, paletteFor, SERIES } from "../participant-colors";

describe("paletteFor", () => {
  it("gives fixed groups their fixed colour, whatever else is present", () => {
    const a = paletteFor("link", ["Poster", "Team invite link"]);
    const b = paletteFor("link", ["Poster"]);
    expect(a.color.get("Poster")).toBe(SERIES[1]);
    expect(b.color.get("Poster")).toBe(SERIES[1]);
  });

  it("orders coloured groups first and grey ones last, and only lists groups present", () => {
    const p = paletteFor("link", ["No tracked link", "Poster", "Team invite link"]);
    expect(p.order).toEqual(["Team invite link", "Poster", "No tracked link"]);
  });

  it("hands new links the spare hues in name order, then grey", () => {
    const p = paletteFor("link", ["zeta", "alpha", "beta", "gamma"]);
    expect(p.color.get("alpha")).toBe(SERIES[5]);
    expect(p.color.get("beta")).toBe(SERIES[6]);
    expect(p.color.get("gamma")).toBe(SERIES[7]);
    expect(p.color.get("zeta")).toBe(NEUTRAL);
  });

  it("keeps Camp Hub the same colour as a link and as a heard-from answer", () => {
    expect(paletteFor("link", ["Camp Hub"]).color.get("Camp Hub")).toBe(paletteFor("heard", ["Camp Hub"]).color.get("Camp Hub"));
  });
});
