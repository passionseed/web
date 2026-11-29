import { act } from "react";
import { render } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { GLYPH_START_MS, GlyphTitle } from "../GlyphTitle";

describe("GlyphTitle", () => {
  it("gives screen readers the real word and hides the glyph visual", () => {
    const { container } = render(<GlyphTitle />);
    const sr = container.querySelector(".sr-only");
    expect(sr?.textContent).toBe(ELEMENTAL.edition);
    const visual = container.querySelector('[aria-hidden="true"]');
    expect(visual?.textContent).toBe(ELEMENTAL.edition);
  });

  it("animates the four poster letters in story order, m, e, l, a, from 1200ms", () => {
    const { container } = render(<GlyphTitle />);
    const letters = Array.from(container.querySelectorAll<HTMLElement>("[data-glyph]"));
    expect(letters.map((l) => l.dataset.glyph)).toEqual(["water", "earth", "air", "fire"]);
    const byStart = [...letters].sort((a, b) => parseInt(a.style.getPropertyValue("--t")) - parseInt(b.style.getPropertyValue("--t")));
    expect(byStart.map((l) => l.querySelector("[data-glyph-letter]")?.textContent)).toEqual(["m", "e", "l", "a"]);
    expect(byStart[0].style.getPropertyValue("--t")).toBe("1200ms");
    expect(Math.min(...Object.values(GLYPH_START_MS))).toBe(1200);
  });

  it("splits every glyph into three CSS-driven frames with no inline colour or visibility", () => {
    const { container } = render(<GlyphTitle />);
    for (const letter of Array.from(container.querySelectorAll<HTMLElement>("[data-glyph]"))) {
      const frames = letter.querySelectorAll("g[data-b]");
      expect(Array.from(frames).map((g) => g.getAttribute("data-b"))).toEqual(["0", "1", "2"]);
      expect(Array.from(frames).every((g) => g.querySelectorAll("rect").length > 0)).toBe(true);
      const svg = letter.querySelector<SVGElement>("svg[data-glyph-pixels]");
      expect(svg?.style.visibility).toBe("");
      expect(svg?.style.bottom).toContain("var(--glyph-lift, 0.215em)");
      expect(letter.querySelector<HTMLElement>("[data-glyph-letter]")?.style.color).toBe("");
    }
  });

  it("hydrates the server markup without a mismatch", async () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<GlyphTitle />);
    document.body.appendChild(container);
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const recoverable: unknown[] = [];
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <GlyphTitle />, { onRecoverableError: (e) => recoverable.push(e) });
    });
    expect(recoverable).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    act(() => root?.unmount());
    errors.mockRestore();
    container.remove();
  });

  it("passes className and style through, so the lift can be tuned", () => {
    const { container } = render(<GlyphTitle className="block" style={{ "--glyph-lift": "0.2em" } as React.CSSProperties} />);
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("block");
    expect(root.style.getPropertyValue("--glyph-lift")).toBe("0.2em");
  });
});
