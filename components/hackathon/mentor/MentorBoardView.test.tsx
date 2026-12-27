import { act, fireEvent, render, screen } from "@testing-library/react";

import { MentorBoardView } from "./MentorBoardView";

jest.mock("next/dynamic", () => () => () => <div data-testid="canvas" />);

function setPhone(matches: boolean) {
  window.matchMedia = jest.fn().mockReturnValue({ matches, addEventListener: jest.fn(), removeEventListener: jest.fn() });
}

const panel = () => screen.getByTestId("canvas").parentElement as HTMLElement;

describe("MentorBoardView full screen", () => {
  afterEach(() => {
    delete (HTMLElement.prototype as { requestFullscreen?: unknown }).requestFullscreen;
  });

  it("shows nothing on a phone", () => {
    setPhone(true);
    const { container } = render(<MentorBoardView bookingId="b1" elements={[{}]} />);
    expect(container.innerHTML).toBe("");
  });

  it("asks the browser for full screen and covers the window", () => {
    setPhone(false);
    const request = jest.fn().mockResolvedValue(undefined);
    HTMLElement.prototype.requestFullscreen = request;
    render(<MentorBoardView bookingId="b1" elements={[{}]} />);
    expect(panel().dataset.full).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "เปิดเต็มจอ" }));
    expect(request).toHaveBeenCalledTimes(1);
    expect(panel().dataset.full).toBe("true");
    expect(panel().className).toContain("fixed");
  });

  it("covers the window without the Fullscreen API, and Esc or the button closes it", () => {
    setPhone(false);
    render(<MentorBoardView bookingId="b1" elements={[{}]} />);

    fireEvent.click(screen.getByRole("button", { name: "เปิดเต็มจอ" }));
    expect(panel().dataset.full).toBe("true");
    act(() => {
      fireEvent.keyDown(window, { key: "Escape" });
    });
    expect(panel().dataset.full).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "เปิดเต็มจอ" }));
    fireEvent.click(screen.getByRole("button", { name: "ออกจากเต็มจอ (Esc)" }));
    expect(panel().dataset.full).toBeUndefined();
  });
});
