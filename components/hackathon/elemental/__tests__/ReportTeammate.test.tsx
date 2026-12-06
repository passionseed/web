import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { REPORT_COPY, ReportTeammate } from "@/components/hackathon/elemental/ReportTeammate";
import { REPORT_REASON_TH } from "@/lib/hackathon/elemental/member-report";

const TOKEN = "a".repeat(32);
const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = realFetch;
});

const roster = [
  { name: "มิว", you: true },
  { name: "ต้น" },
  { name: "ฝน" },
];

function openForm() {
  fireEvent.click(screen.getByRole("button", { name: REPORT_COPY.open }));
}

it("offers every teammate but you, and sends the place and name with the reason", async () => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  render(<ReportTeammate token={TOKEN} roster={roster} />);
  openForm();
  expect(screen.queryByRole("radio", { name: "มิว" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "ฝน" }));
  fireEvent.click(screen.getByRole("radio", { name: REPORT_REASON_TH.behaviour }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: " พูดแรง " } });
  fireEvent.click(screen.getByRole("button", { name: REPORT_COPY.send }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(REPORT_COPY.sent));
  expect(fetchMock).toHaveBeenCalledWith(`/api/hackathon/elemental/${TOKEN}/report`, expect.objectContaining({ method: "POST" }));
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ index: 2, name: "ฝน", reason: "behaviour", note: "พูดแรง" });
});

it("asks for a teammate and a reason before sending", () => {
  render(<ReportTeammate token={TOKEN} roster={roster} />);
  openForm();
  fireEvent.click(screen.getByRole("button", { name: REPORT_COPY.send }));
  expect(screen.getByRole("alert")).toHaveTextContent(REPORT_COPY.pickWho);
  fireEvent.click(screen.getByRole("radio", { name: "ต้น" }));
  fireEvent.click(screen.getByRole("button", { name: REPORT_COPY.send }));
  expect(screen.getByRole("alert")).toHaveTextContent(REPORT_COPY.pickWhat);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("shows the server's reason when it refuses", async () => {
  fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: "teammate_not_found" }) });
  render(<ReportTeammate token={TOKEN} roster={roster} />);
  openForm();
  fireEvent.click(screen.getByRole("radio", { name: "ต้น" }));
  fireEvent.click(screen.getByRole("radio", { name: REPORT_REASON_TH.other }));
  fireEvent.click(screen.getByRole("button", { name: REPORT_COPY.send }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("รีเฟรช"));
});

it("shows nothing for a team of one", () => {
  const { container } = render(<ReportTeammate token={TOKEN} roster={[{ name: "มิว", you: true }]} />);
  expect(container).toBeEmptyDOMElement();
});

it("saves nothing in the demo", async () => {
  render(<ReportTeammate token={TOKEN} roster={roster} demo />);
  openForm();
  fireEvent.click(screen.getByRole("radio", { name: "ต้น" }));
  fireEvent.click(screen.getByRole("radio", { name: REPORT_REASON_TH.other }));
  fireEvent.click(screen.getByRole("button", { name: REPORT_COPY.send }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(REPORT_COPY.demoSent));
  expect(fetchMock).not.toHaveBeenCalled();
});
