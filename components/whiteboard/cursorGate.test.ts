import { shouldSendCursor } from "./cursorGate";

const pointers = (n: number) => new Map(Array.from({ length: n }, (_, i) => [i + 1, { x: i, y: i }]));

describe("shouldSendCursor", () => {
  it("sends a mouse hovering or dragging, and one finger", () => {
    expect(shouldSendCursor({ pointersMap: pointers(0) })).toBe(true);
    expect(shouldSendCursor({ pointersMap: pointers(1) })).toBe(true);
  });

  it("stays quiet during a pinch or two-finger pan, so the cursor never flicks between fingers", () => {
    expect(shouldSendCursor({ pointersMap: pointers(2) })).toBe(false);
    expect(shouldSendCursor({ pointersMap: pointers(3) })).toBe(false);
  });

  it("sends when Excalidraw leaves the pointers out", () => {
    expect(shouldSendCursor({})).toBe(true);
  });
});
