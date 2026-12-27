import { fireEvent, render, screen } from "@testing-library/react";

import { recordRadarStartOptionInterest } from "@/lib/supabase/radar";
import type { RadarStartOption } from "../RadarSkillExperience";
import { SkillStartOptions } from "../SkillStartOptions";

jest.mock("@/lib/supabase/radar", () => ({ recordRadarStartOptionInterest: jest.fn().mockResolvedValue(undefined) }));

const option: RadarStartOption = {
  id: "option-1",
  kind: "youtube",
  title_th: "ลองดูคลิปนี้",
  summary_th: null,
  provider: "YouTube",
  destination_url: "https://example.com/clip",
  destination_ref: null,
  metadata: { duration: "10 นาที" },
};

test("records opening the option and one answer about it", async () => {
  render(<SkillStartOptions options={[option]} />);
  expect(screen.getByText("YouTube · 10 นาที")).toBeInTheDocument();

  const link = screen.getByRole("link", { name: "เปิดดู" });
  expect(link).toHaveAttribute("href", "https://example.com/clip");
  fireEvent.click(link);
  expect(recordRadarStartOptionInterest).toHaveBeenCalledWith("option-1", "opened", null);

  fireEvent.click(screen.getByRole("button", { name: "บอกว่าสนใจ" }));
  expect(await screen.findByRole("status")).toHaveTextContent("สนใจแล้ว");
  expect(recordRadarStartOptionInterest).toHaveBeenLastCalledWith("option-1", "interested", null);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("shows nothing without options", () => {
  const { container } = render(<SkillStartOptions options={[]} />);
  expect(container).toBeEmptyDOMElement();
});
