import { crowdBlocks, demoElementSelect, ELEMENT_ORDER, stepElement } from "../element-select";

describe("element select helpers", () => {
  it("steps round the row both ways, in the landing page's order", () => {
    expect(ELEMENT_ORDER).toEqual(["earth", "water", "air", "fire", "aether"]);
    expect(stepElement("earth", 1)).toBe("water");
    expect(stepElement("aether", 1)).toBe("earth");
    expect(stepElement("earth", -1)).toBe("aether");
  });

  it("fills crowd blocks against the busiest element, at least one when any team is there", () => {
    expect(crowdBlocks(24, 24)).toBe(6);
    expect(crowdBlocks(12, 24)).toBe(3);
    expect(crowdBlocks(1, 24)).toBe(1);
    expect(crowdBlocks(0, 24)).toBe(0);
    expect(crowdBlocks(0, 0)).toBe(0);
  });

  it("builds the demo from the query", () => {
    expect(demoElementSelect({}).element).toBe("earth");
    expect(demoElementSelect({}).setBy).toBe("staff");
    expect(demoElementSelect({ element: "none" })).toMatchObject({ element: null, setBy: null });
    expect(demoElementSelect({ element: "fire", by: "team" })).toMatchObject({ element: "fire", setBy: "team" });
    expect(demoElementSelect({ locked: "handedIn", island: "0" })).toMatchObject({ locked: "handedIn", onIsland: false });
    expect(demoElementSelect({ locked: "nope" }).locked).toBe("open");
  });
});
