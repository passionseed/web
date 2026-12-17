import { ELEMENTAL, prizeTotal } from "../facts";

describe("Elemental prize facts", () => {
  it("adds the three prizes, the element prizes and the sponsor prizes up to the total", () => {
    const places = ELEMENTAL.prizes.reduce((sum, p) => sum + p.cashBaht + p.creditBaht, 0);
    const elements = ELEMENTAL.elements.length * ELEMENTAL.elementPrizeCreditBaht;
    const sponsors = ELEMENTAL.sponsorPrizes.reduce((sum, s) => sum + s.valueBaht, 0);
    expect(places + elements + sponsors).toBe(ELEMENTAL.prizeTotalBaht);
  });

  it("prints the total as 48,000", () => {
    expect(prizeTotal()).toBe("48,000");
  });
});
