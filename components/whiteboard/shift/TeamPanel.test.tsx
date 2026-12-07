import { fireEvent, render, screen } from "@testing-library/react";

import { panelPlacement, TeamPanel } from "./TeamPanel";

const OWNER = "11111111-1111-4111-8111-111111111111";
const MATE = "22222222-2222-4222-8222-222222222222";
const WATCHER = "33333333-3333-4333-8333-333333333333";
const names: Record<string, string> = { [OWNER]: "Mint", [MATE]: "Ploy", [WATCHER]: "Ton" };

function panel(props: Partial<Parameters<typeof TeamPanel>[0]> = {}) {
  const handlers = { onChange: jest.fn(), onTransfer: jest.fn(), onClose: jest.fn(), onInvite: jest.fn() };
  render(
    <TeamPanel
      access={{ owner: OWNER, editors: [] }}
      at={{ x: 400, y: 100 }}
      canManage
      people={[{ userId: OWNER, name: "Mint", role: "owner" }]}
      nameOf={(id) => names[id] ?? "Someone"}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe("TeamPanel", () => {
  it("offers the board's owner a way to invite people when nobody can join the team yet", () => {
    const { onInvite } = panel();
    fireEvent.click(screen.getByRole("button", { name: /ชวนเพื่อนเข้าบอร์ด/ }));
    expect(onInvite).toHaveBeenCalledTimes(1);
  });

  it("tells a canvas owner who cannot invite whom to ask", () => {
    panel({ onInvite: undefined });
    expect(screen.queryByRole("button", { name: /ชวนเพื่อนเข้าบอร์ด/ })).toBeNull();
    expect(screen.getByText(/เจ้าของบอร์ด/)).toBeInTheDocument();
  });

  it("adds a board editor to the team", () => {
    const { onChange } = panel({
      people: [
        { userId: OWNER, name: "Mint", role: "owner" },
        { userId: MATE, name: "Ploy", role: "editor" },
      ],
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /Ploy/ }));
    expect(onChange).toHaveBeenCalledWith([MATE]);
  });

  it("shows why someone who can only view the board cannot join", () => {
    const { onChange } = panel({
      people: [
        { userId: OWNER, name: "Mint", role: "owner" },
        { userId: WATCHER, name: "Ton", role: "viewer" },
      ],
    });
    const box = screen.getByRole("checkbox", { name: /Ton/ });
    expect(box).toBeDisabled();
    fireEvent.click(box);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(/เปลี่ยนเป็น Editor/)).toBeInTheDocument();
  });

  describe("placement", () => {
    const phone = { w: 390, h: 844 };

    it("opens under the tag when there is room", () => {
      expect(panelPlacement({ x: 300, y: 100 }, phone)).toEqual({
        left: 12,
        width: 300,
        place: { top: 108, maxHeight: 724 },
      });
    });

    it("opens above the tag near the bottom of the screen", () => {
      const { place } = panelPlacement({ x: 300, y: 760 }, phone);
      // The tag's top is 34px above the corner; the panel ends 8px above that.
      expect(place).toEqual({ bottom: 844 - (760 - 34 - 8), maxHeight: 760 - 34 - 8 - 12 });
    });

    it("stays 12px inside both side edges", () => {
      expect(panelPlacement({ x: 1000, y: 100 }, phone).left).toBe(390 - 300 - 12);
      expect(panelPlacement({ x: 40, y: 100 }, phone).left).toBe(12);
      expect(panelPlacement({ x: 200, y: 100 }, { w: 300, h: 600 }).width).toBe(276);
    });
  });
});
