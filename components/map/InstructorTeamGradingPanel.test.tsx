import { render, screen, within } from "@testing-library/react";

import {
  getTeamMembers,
  getTeamProgressForInstructor,
} from "@/lib/supabase/team-progress";
import { InstructorTeamGradingPanel } from "./InstructorTeamGradingPanel";

jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/supabase/team-progress", () => ({
  getTeamMembers: jest.fn(),
  getTeamProgressForInstructor: jest.fn(),
  updateTeamNodeStatus: jest.fn(),
  clearHelpRequest: jest.fn(),
}));
jest.mock("./FileSubmissionViewer", () => ({ FileSubmissionViewer: () => null }));

it("gives each member their own status when nobody has a username", async () => {
  const noName = { username: null, full_name: null, avatar_url: null };
  jest.mocked(getTeamMembers).mockResolvedValue([
    { user_id: "user-aaaaaa", is_leader: false, profiles: noName },
    { user_id: "user-bbbbbb", is_leader: false, profiles: noName },
  ]);
  jest.mocked(getTeamProgressForInstructor).mockResolvedValue({
    "node-1": {
      status: "in_progress",
      assigned_to: "user-bbbbbb",
      member_progress: [{ user_id: "user-bbbbbb", node_status: "passed", ...noName }],
    },
  } as never);

  render(
    <InstructorTeamGradingPanel
      selectedNode={{ id: "node-1", position: { x: 0, y: 0 }, data: { title: "Node" } } as never}
      mapId="map-1"
      teamId="team-1"
    />,
  );

  const rowOf = async (name: string) =>
    within((await screen.findByText(name)).parentElement!.parentElement!);
  expect((await rowOf("สมาชิก aaaaaa")).getByText("Not Started")).toBeTruthy();
  expect((await rowOf("สมาชิก bbbbbb")).getByText("passed")).toBeTruthy();
  expect(screen.getByText(/Assigned to: สมาชิก bbbbbb/)).toBeTruthy();
});
