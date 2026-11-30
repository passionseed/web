import { render, screen, within } from "@testing-library/react";

import { AGE_GROUPS } from "@/components/hackathon/elemental/ai-tools";

import ElementalAiToolsPage, { metadata } from "./page";

describe("/hackathon/elemental/ai-tools", () => {
  it("renders each tool, linked to its own site, inside its own age group only", () => {
    render(<ElementalAiToolsPage />);
    const sections = AGE_GROUPS.map((g) => ({ g, el: screen.getByRole("region", { name: g.title }) }));
    for (const { g, el } of sections) {
      for (const t of g.tools) {
        for (const l of t.links) {
          const link = within(el).getByRole("link", { name: l.name });
          expect(link).toHaveAttribute("href", l.href);
          expect(link).toHaveAttribute("target", "_blank");
          for (const other of sections) {
            if (other.g !== g) expect(within(other.el).queryByRole("link", { name: l.name })).toBeNull();
          }
        }
      }
    }
  });

  it("marks every tool in the 18+ group as 18+", () => {
    render(<ElementalAiToolsPage />);
    const adults = AGE_GROUPS.find((g) => g.id === "adults")!;
    const el = screen.getByRole("region", { name: adults.title });
    expect(within(el).getAllByText("[18+]")).toHaveLength(adults.tools.length);
  });

  it("has Thai metadata and its own Open Graph URL", () => {
    expect(metadata.title).toBe("เครื่องมือ AI เขียนโค้ดฟรี | Elemental Hackathon");
    expect(metadata.openGraph).toMatchObject({ locale: "th_TH", url: "/hackathon/elemental/ai-tools" });
    expect(String(metadata.description)).not.toContain("—");
  });
});
