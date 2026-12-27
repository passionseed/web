import { fitOnOpen, type FitApi, focusElement, openingView, type FocusApi } from "./focusElement";

type Element = ReturnType<FocusApi["getSceneElements"]>[number];

const el = (id: string, type: string, isDeleted = false) => ({ id, type, isDeleted }) as unknown as Element;

function fakeApi(elements: Element[], zoom = 1.5) {
  const scrollToContent = jest.fn();
  const api = {
    getSceneElements: () => elements,
    getAppState: () => ({ zoom: { value: zoom } }),
    scrollToContent,
  } as unknown as FocusApi;
  return { api, scrollToContent };
}

const FRAME = el("frame_A1", "frame");
const NOTE = el("note-7", "rectangle");

describe("focusElement", () => {
  it("fits a frame (a SHIFT canvas) to the screen", () => {
    const { api, scrollToContent } = fakeApi([NOTE, FRAME]);
    expect(focusElement(api, "frame_A1", false)).toBe(true);
    expect(scrollToContent).toHaveBeenCalledTimes(1);
    expect(scrollToContent).toHaveBeenCalledWith(FRAME, { fitToViewport: true, viewportZoomFactor: 0.9, animate: true });
  });

  it("centres a note without zooming in past the current zoom or 100%", () => {
    const { api, scrollToContent } = fakeApi([FRAME, NOTE], 0.6);
    expect(focusElement(api, "note-7", false)).toBe(true);
    expect(scrollToContent).toHaveBeenCalledWith(NOTE, expect.objectContaining({ fitToViewport: true, maxZoom: 0.6, animate: true }));

    const zoomedIn = fakeApi([NOTE], 2.5);
    focusElement(zoomedIn.api, "note-7", false);
    expect(zoomedIn.scrollToContent).toHaveBeenCalledWith(NOTE, expect.objectContaining({ maxZoom: 1 }));
  });

  it("tolerates a broken zoom value", () => {
    const { api, scrollToContent } = fakeApi([NOTE], Number.NaN);
    focusElement(api, "note-7", false);
    expect(scrollToContent).toHaveBeenCalledWith(NOTE, expect.objectContaining({ maxZoom: 1 }));
  });

  it("jumps without animation for reduced motion", () => {
    const { api, scrollToContent } = fakeApi([FRAME, NOTE]);
    focusElement(api, "frame_A1", true);
    focusElement(api, "note-7", true);
    for (const call of scrollToContent.mock.calls) expect(call[1]).toMatchObject({ animate: false });
  });

  it("returns false and moves nothing for a missing or deleted element", () => {
    const { api, scrollToContent } = fakeApi([FRAME, el("gone", "rectangle", true)]);
    expect(focusElement(api, "nope", false)).toBe(false);
    expect(focusElement(api, "gone", false)).toBe(false);
    expect(scrollToContent).not.toHaveBeenCalled();
  });
});

describe("openingView and fitOnOpen", () => {
  const box = (x: number, y: number, width: number, height: number, isDeleted = false) =>
    ({ id: `b${x}-${y}`, type: "rectangle", x, y, width, height, isDeleted }) as unknown as Element;
  // An Elemental team board's frame is 4416 x 1012 at (100, 100).
  const TEAM = [box(100, 100, 4416, 1012), box(200, 300, 260, 180)];
  const fitApi = (elements: Element[]) => {
    const updateScene = jest.fn();
    return { api: { getSceneElements: () => elements, updateScene } as unknown as FitApi, updateScene };
  };

  it("fits and centres an Elemental team board on a laptop, at the exact zoom", () => {
    const view = openingView(TEAM as never, { width: 1440, height: 900 })!;
    expect(view.zoom).toBeCloseTo((1440 * 0.9) / 4416);
    // The board's middle lands in the screen's middle.
    expect((100 + 4416 / 2 + view.scrollX) * view.zoom).toBeCloseTo(720);
    expect((100 + 1012 / 2 + view.scrollY) * view.zoom).toBeCloseTo(450);
    const { api, updateScene } = fitApi(TEAM);
    expect(fitOnOpen(api, { width: 1440, height: 900 })).toBe(true);
    expect(updateScene).toHaveBeenCalledWith({ appState: { zoom: { value: view.zoom }, scrollX: view.scrollX, scrollY: view.scrollY } });
  });

  it("leaves phones and huge boards at Excalidraw's opening", () => {
    const phone = fitApi(TEAM);
    expect(fitOnOpen(phone.api, { width: 390, height: 844 })).toBe(false);
    expect(phone.updateScene).not.toHaveBeenCalled();
    expect(fitOnOpen(fitApi([box(0, 0, 20000, 9000)]).api, { width: 1440, height: 900 })).toBe(false);
  });

  it("never zooms a small board past 100% and skips deleted or empty scenes", () => {
    expect(openingView([box(0, 0, 200, 100) as never], { width: 1440, height: 900 })!.zoom).toBe(1);
    expect(openingView([box(0, 0, 9000, 9000, true) as never, box(0, 0, 200, 100) as never], { width: 1440, height: 900 })!.zoom).toBe(1);
    expect(openingView([], { width: 1440, height: 900 })).toBeNull();
    expect(fitOnOpen(fitApi([]).api, { width: 1440, height: 900 })).toBe(false);
  });
});
