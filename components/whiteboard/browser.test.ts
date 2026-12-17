import { openInNewTab } from "./browser";

describe("openInNewTab", () => {
  const realOpen = window.open;
  afterEach(() => {
    window.open = realOpen;
  });

  it("opens the tab before the wait and points it at the page", async () => {
    const tab = { closed: false, close: jest.fn(), location: { href: "" } };
    window.open = jest.fn(() => tab as unknown as Window);
    let resolve!: (url: string) => void;
    const done = openInNewTab(() => new Promise((r) => (resolve = r)));
    expect(window.open).toHaveBeenCalledWith("", "_blank");
    resolve("/whiteboard/new");
    await done;
    expect(tab.location.href).toBe("/whiteboard/new");
  });

  it("closes the empty tab when making the page fails", async () => {
    const tab = { closed: false, close: jest.fn(), location: { href: "" } };
    window.open = jest.fn(() => tab as unknown as Window);
    await expect(openInNewTab(() => Promise.reject(new Error("nope")))).rejects.toThrow("nope");
    expect(tab.close).toHaveBeenCalled();
  });
});
