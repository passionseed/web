import { stopLabel } from "@/components/shift/high/stops/StopsScene";
import { STOPS } from "@/lib/content/shift-high/stops";

import { boardHref, mapHref, readView, workAt } from "./stopView";
import { mindsAt, piecesAt, SAMPLE_WORK } from "./stopWorkSample";

const read = (href: string) => readView(Object.fromEntries(new URL(href, "https://x.test").searchParams));

describe("the 7-stop preview's address", () => {
  it("starts with a team at stop 3, part way, and nothing open", () => {
    expect(readView({})).toEqual({ team: "base", record: { 1: "seen", 2: "sent" }, station: 3, place: { name: expect.any(String), checked: true }, proven: [1, 2], confirmed: [1], green: false, work: "working", canvas: null, stop: null });
  });

  it("ignores values it does not know", () => {
    expect(readView({ work: "done", stop: "8", team: ["green"], canvas: "yes" })).toEqual(readView({}));
  });

  it("keeps the state on the way to the board and back", () => {
    const view = { ...readView({ team: "green", work: "sent", canvas: "7" }), stop: 5 };
    expect(read(mapHref(view))).toEqual(view);
    expect(read(boardHref(view, 2))).toEqual({ ...view, stop: 2 });
  });

  it("has sent every stop behind the ship and nothing ahead of it", () => {
    const view = readView({ work: "working" });
    expect(STOPS.map((stop) => workAt(view, stop.n))).toEqual(["sent", "sent", "working", "empty", "empty", "empty", "empty"]);
  });
});

it("has teams without a partner, and with a place nobody has checked yet", () => {
  expect(readView({ team: "solo" })).toMatchObject({ station: 4, place: null });
  expect(readView({ team: "wait" })).toMatchObject({ station: 2, place: { checked: false } });
  expect(readView({ team: "idea" })).toMatchObject({ station: 1, proven: [], record: {} });
  for (const team of ["solo", "wait", "green", "idea"]) expect(read(mapHref(readView({ team })))).toEqual(readView({ team }));
});

describe("the made-up team's work", () => {
  it("covers every stop, and grows from empty to sent", () => {
    for (const { n } of STOPS) {
      expect(SAMPLE_WORK[n]).toBeDefined();
      expect(piecesAt(n, "empty")).toHaveLength(0);
      expect(mindsAt(n, "empty")).toHaveLength(0);
      expect(piecesAt(n, "working").length).toBeGreaterThan(1);
      expect(piecesAt(n, "sent").length).toBeGreaterThan(piecesAt(n, "working").length);
      expect(mindsAt(n, "sent").length).toBeGreaterThan(mindsAt(n, "working").length);
    }
  });

  it.each([false, true])("keeps every piece inside its area and off the others (without a partner: %s)", (solo) => {
    for (const { n } of STOPS) {
      const pieces = piecesAt(n, "sent", solo);
      for (const [i, a] of pieces.entries()) {
        expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= 360 && a.y + a.height <= 236).toBe(true);
        for (const b of pieces.slice(i + 1)) {
          const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart).toBe(true);
        }
      }
    }
  });
});

it("writes on the map who says a step happened", () => {
  const view = readView({});
  expect(stopLabel(STOPS[0], view)).toBe("คุยแล้ว พี่ยืนยัน");
  expect(stopLabel(STOPS[1], view)).toBe("ทีมบอกว่าไปดูแล้ว");
  expect(stopLabel(STOPS[2], view)).toBe("ทีมอยู่ตรงนี้");
});
