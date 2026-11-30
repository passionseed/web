import { phoneVariants } from "../duplicate-signup";

describe("phoneVariants", () => {
  it("finds a number saved with 0 or with +66", () => {
    expect(phoneVariants("0812345678")).toEqual(["0812345678", "+66812345678"]);
    expect(phoneVariants("+66812345678")).toEqual(["+66812345678", "0812345678"]);
  });

  it("ignores spaces and dashes", () => {
    expect(phoneVariants("081-234 5678")).toEqual(["0812345678", "+66812345678"]);
  });

  it("leaves anything else as typed", () => {
    expect(phoneVariants("12345")).toEqual(["12345"]);
  });
});
