import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TEAM_ELEMENT_COPY, TeamElementPicker } from "@/components/hackathon/elemental/TeamElementPicker";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const UNTIL = "4 ธ.ค. 18:00 น.";
const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeEach(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
});

function radio(name: string): HTMLElement {
  return screen.getByRole("radio", { name: new RegExp(name) });
}

/** The locked line, with the LINE handle to message for a change. */
function expectLockedLine() {
  const line = screen.getByTestId("team-element-locked");
  expect(line).toHaveTextContent(`${TEAM_ELEMENT_COPY.locked(UNTIL)} ${SHIFT_PAYMENT.lineId}`);
  expect(screen.getByRole("link", { name: SHIFT_PAYMENT.lineId })).toHaveAttribute("href", SHIFT_PAYMENT.lineUrl);
}

function checkedNames(): string[] {
  return screen
    .getAllByRole("radio")
    .filter((r) => r.getAttribute("aria-checked") === "true")
    .map((r) => r.textContent ?? "");
}

describe("TeamElementPicker", () => {
  it("offers all five elements when nothing is picked", () => {
    render(<TeamElementPicker token="tok" element={null} locked={false} until={UNTIL} />);
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(checkedNames()).toEqual([]);
    expect(screen.getByText(TEAM_ELEMENT_COPY.intro(UNTIL))).toBeInTheDocument();
    expect(screen.getByText(TEAM_ELEMENT_COPY.unpicked)).toBeInTheDocument();
    // Each choice carries its problem line.
    expect(radio("ธาตุลม")).toHaveTextContent("ฝุ่นและควันพิษในอากาศ");
  });

  it("marks the team's element when one is picked", () => {
    render(<TeamElementPicker token="tok" element="fire" locked={false} until={UNTIL} />);
    expect(radio("ธาตุไฟ")).toHaveAttribute("aria-checked", "true");
    expect(checkedNames()).toHaveLength(1);
    expect(screen.queryByText(TEAM_ELEMENT_COPY.unpicked)).not.toBeInTheDocument();
  });

  it("shows the choice without radios once locked", () => {
    render(<TeamElementPicker token="tok" element="water" locked until={UNTIL} />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(screen.getByText("ธาตุน้ำ")).toBeInTheDocument();
    expect(screen.getByText("น้ำเสียที่ไหลลงแม่น้ำ")).toBeInTheDocument();
    expectLockedLine();
    expect(screen.queryByText(TEAM_ELEMENT_COPY.lockedUnpicked)).not.toBeInTheDocument();
  });

  it("says staff are picking when locked with no element", () => {
    render(<TeamElementPicker token="tok" element={null} locked until={UNTIL} />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(screen.getByText(TEAM_ELEMENT_COPY.lockedUnpicked)).toBeInTheDocument();
    expectLockedLine();
  });

  it("saves a pick and refreshes the page", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    render(<TeamElementPicker token="tok" element="fire" locked={false} until={UNTIL} />);
    fireEvent.click(radio("ธาตุน้ำ"));

    expect(await screen.findByRole("status")).toHaveTextContent(TEAM_ELEMENT_COPY.saved);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/hackathon/elemental/tok/team-element");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ element: "water" });
    expect(radio("ธาตุน้ำ")).toHaveAttribute("aria-checked", "true");
    expect(radio("ธาตุไฟ")).toHaveAttribute("aria-checked", "false");
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("doesn't save the element that is already picked", () => {
    render(<TeamElementPicker token="tok" element="fire" locked={false} until={UNTIL} />);
    fireEvent.click(radio("ธาตุไฟ"));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("switches to the locked view when the server says 409", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 409 });
    render(<TeamElementPicker token="tok" element="earth" locked={false} until={UNTIL} />);
    fireEvent.click(radio("ธาตุลม"));

    expect(await screen.findByTestId("team-element-locked")).toBeInTheDocument();
    expectLockedLine();
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    // The pick didn't save, so the team keeps its element.
    expect(screen.getByText("ธาตุดิน")).toBeInTheDocument();
    expect(screen.queryByText("ธาตุลม")).not.toBeInTheDocument();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it.each([
    ["a server error", () => fetchMock.mockResolvedValue({ ok: false, status: 500 })],
    ["a network error", () => fetchMock.mockRejectedValue(new TypeError("offline"))],
  ])("says the save failed on %s and keeps the choice", async (_label, arrange) => {
    arrange();
    render(<TeamElementPicker token="tok" element={null} locked={false} until={UNTIL} />);
    fireEvent.click(radio("ธาตุอีเธอร์"));

    expect(await screen.findByRole("alert")).toHaveTextContent(TEAM_ELEMENT_COPY.failed);
    expect(checkedNames()).toEqual([]);
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    await waitFor(() => expect(radio("ธาตุอีเธอร์")).not.toBeDisabled());
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("picks without saving on the demo page", async () => {
    render(<TeamElementPicker token="demo" element={null} locked={false} until={UNTIL} demo />);
    fireEvent.click(radio("ธาตุดิน"));

    expect(await screen.findByRole("status")).toHaveTextContent(TEAM_ELEMENT_COPY.savedDemo);
    expect(radio("ธาตุดิน")).toHaveAttribute("aria-checked", "true");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
