import { fireEvent, render, screen } from "@testing-library/react";

import { fullHealth } from "@/lib/elemental/island/healing";
import type { ElementalPublicEdition, ElementalPublicIsland } from "@/lib/supabase/elemental";
import { ISLAND_COPY } from "@/components/hackathon/elemental/island/copy";

const mockIsland = jest.fn<Promise<ElementalPublicIsland | null>, [ElementalPublicEdition]>();

jest.mock("@/lib/supabase/elemental", () => ({
  ...jest.requireActual("@/lib/supabase/elemental"),
  getElementalPublicIsland: (edition: ElementalPublicEdition) => mockIsland(edition),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("@/components/hackathon/elemental/fonts", () => ({ trirong: { variable: "font-trirong" } }));
jest.mock("@/components/hackathon/elemental/island/live/ElementalIslandCanvas", () => ({ __esModule: true, default: () => null }));
const mockGetUser = jest.fn();
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: () => mockGetUser() } }) }));
const mockViewer = jest.fn();
jest.mock("@/lib/hackathon/elemental/island-viewer", () => ({ loadIslandViewer: (...args: unknown[]) => mockViewer(...args) }));

import ElementalIslandPage, { dynamic, metadata } from "@/app/hackathon/island/page";

async function renderPage(params: Record<string, string>) {
  render(await ElementalIslandPage({ searchParams: Promise.resolve(params) }));
}

beforeEach(() => {
  mockIsland.mockReset();
  mockGetUser.mockReset().mockResolvedValue({ data: { user: null } });
  mockViewer.mockReset().mockResolvedValue(null);
});

describe("/hackathon/island page", () => {
  it("is read at request time and kept out of search", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("reads the event edition by default and shows its legend", async () => {
    mockIsland.mockResolvedValue({
      edition: "elemental-2026",
      plots: [{ slot: 5, element: "earth", projectName: "Soil Diary", counted: 1, boxes: 1, lit: false, badges: 0 }],
      health: fullHealth(),
    });
    await renderPage({});
    expect(mockIsland).toHaveBeenCalledWith("elemental-2026");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    // The legend opens in a sheet from the floating plot-list button.
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.legendButton }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Soil Diary");
  });

  it("passes ?screen=1 and an allowed ?edition through", async () => {
    mockIsland.mockResolvedValue({ edition: "elemental-dryrun", plots: [], health: fullHealth() });
    await renderPage({ screen: "1", edition: "elemental-dryrun" });
    expect(mockIsland).toHaveBeenCalledWith("elemental-dryrun");
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });

  it("gives a signed-in student their own plot, and keeps the shared screen public", async () => {
    const user = { id: "user-1" };
    mockGetUser.mockResolvedValue({ data: { user } });
    mockViewer.mockResolvedValue({ slot: 5, boardHref: "/whiteboard/b1?focus=f1" });
    mockIsland.mockResolvedValue({
      edition: "elemental-2026",
      plots: [{ slot: 5, element: "earth", projectName: "Soil Diary", counted: 1, boxes: 1, lit: false, badges: 0 }],
      health: fullHealth(),
    });
    await renderPage({});
    expect(mockViewer).toHaveBeenCalledWith(user, "elemental-2026");
    expect(document.querySelector('[data-slot="5"]')).toHaveAttribute("data-mine", "true");

    mockViewer.mockClear();
    document.body.innerHTML = "";
    await renderPage({ screen: "1" });
    expect(mockViewer).not.toHaveBeenCalled();
  });

  it("stays the public island when reading the visitor fails", async () => {
    mockGetUser.mockRejectedValue(new Error("no cookies"));
    mockIsland.mockResolvedValue({ edition: "elemental-2026", plots: [], health: fullHealth() });
    await renderPage({});
    expect(screen.getByRole("img")).toBeInTheDocument();
  });
});
