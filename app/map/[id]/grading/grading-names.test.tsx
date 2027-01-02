import { fireEvent, render, screen } from "@testing-library/react";

import { SubmissionList } from "@/components/map/SubmissionList";
import { getSubmissionsForMapServer } from "@/lib/supabase/grading-server";
import { profileFacts } from "@/lib/profile/profileFacts";
import { createClient } from "@/utils/supabase/server";
import { GradingTable } from "./grading-table";

jest.mock("@/utils/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/profile/profileFacts", () => ({ profileFacts: jest.fn() }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("./view-and-grade-dialog", () => ({ ViewAndGradeDialog: () => null }));
jest.mock("./view-submission-dialog", () => ({ ViewSubmissionDialog: () => null }));
jest.mock("./grade-submission-form", () => ({ GradeSubmissionForm: () => null }));

const MAP = "map-1";

const submission = (n: number, profile: object | null): any => ({
  id: `s${n}`,
  submitted_at: `2027-01-0${n}T00:00:00Z`,
  text_answer: null,
  file_urls: null,
  student_node_progress: { id: `p${n}`, status: "submitted", user_id: `user-${n}aaaaaa`, profiles: profile },
  node_assessments: {
    assessment_type: "text_answer",
    is_graded: true,
    map_nodes: { id: "n1", title: "Node", map_id: MAP },
  },
  submission_grades: [],
});

const noName = [1, 2].map((n) => submission(n, { id: `user-${n}aaaaa${n}`, username: null }));

it("grading table searches, sorts and prints rows without a username", () => {
  render(<GradingTable submissions={noName} userId="me" mapId={MAP} />);
  expect(screen.getByText("สมาชิก aaaaa1")).toBeTruthy();
  fireEvent.click(screen.getAllByText("Student")[0]);
  fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "aaaaa2" } });
  expect(screen.queryByText("สมาชิก aaaaa1")).toBeNull();
  expect(screen.getByText("สมาชิก aaaaa2")).toBeTruthy();
});

it("submission list prints rows without a username", () => {
  render(<SubmissionList submissions={noName} onSelectSubmission={jest.fn()} onRefresh={jest.fn()} />);
  expect(screen.getByText("สมาชิก aaaaa1")).toBeTruthy();
  expect(screen.queryByText(/null/)).toBeNull();
});

it("the server hides generated usernames before the rows reach the browser", async () => {
  const email = (name: string) => `${name}@example.com`;
  const person = (n: number, username: string, address: string) => ({
    id: `user-${n}aaaaaa`, username, email: email(address), is_onboarded: false, avatar_url: null,
  });
  // The third person could not be looked up.
  const people = [person(1, "madeup.mail", "madeup.mail"), person(2, "rocketfox", "other.mail")];
  jest.mocked(profileFacts).mockResolvedValue({ data: people, error: null });
  const data = [1, 2, 3].map((n) => submission(n, null));
  const query = { select: () => query, eq: () => query, order: async () => ({ data, error: null }) };
  jest.mocked(createClient).mockResolvedValue({ from: () => query } as never);

  const rows = await getSubmissionsForMapServer(MAP, "me");

  expect(rows.map((r) => r.student_node_progress.profiles.username)).toEqual([
    "สมาชิก aaaaaa",
    "rocketfox",
    "สมาชิก aaaaaa",
  ]);
  expect(JSON.stringify(rows)).not.toMatch(/madeup|@example/);
});
