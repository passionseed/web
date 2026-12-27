import { CERT_PRIZES, certificateKindFor, certificatePrize } from "../certificate-awards";

describe("certificate awards", () => {
  it("has the 8 prizes: one of each place and five element winners", () => {
    const kinds = Object.values(CERT_PRIZES);
    expect(kinds).toHaveLength(8);
    expect(kinds.filter((k) => k === "first")).toHaveLength(1);
    expect(kinds.filter((k) => k === "second")).toHaveLength(1);
    expect(kinds.filter((k) => k === "third")).toHaveLength(1);
    expect(kinds.filter((k) => k === "element")).toHaveLength(5);
  });

  it("gives a prize team its prize, invited or not", () => {
    const [first] = Object.entries(CERT_PRIZES).find(([, k]) => k === "first")!;
    expect(certificatePrize(first)).toBe("first");
    expect(certificateKindFor(first, true)).toBe("first");
    expect(certificateKindFor(first, false)).toBe("first");
  });

  it("gives an invited team the finalist certificate and the rest the one for taking part", () => {
    const other = "00000000-0000-4000-8000-000000000000";
    expect(certificatePrize(other)).toBeNull();
    expect(certificateKindFor(other, true)).toBe("finalist");
    expect(certificateKindFor(other, false)).toBe("participation");
  });

  it("gives a student with no team the one for taking part", () => {
    expect(certificateKindFor(null, false)).toBe("participation");
  });
});
