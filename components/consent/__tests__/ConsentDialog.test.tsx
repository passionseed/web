import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { bornYearsAgo } from "@/lib/consent/fakeSupabase.fixtures";
import { CONSENT_COPY } from "@/lib/consent/copy";

import { ConsentDialog } from "../ConsentDialog";

const fetchMock = jest.fn();
const onSettled = jest.fn();

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

function open(needs = { birthDate: true, guardian: false }) {
  render(<ConsentDialog feature="ai" needs={needs} onSettled={onSettled} />);
}
const typeBirthDate = (value: string) => fireEvent.change(screen.getByLabelText(/วันเกิด/, { selector: "input" }), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: CONSENT_COPY.submit }));
const sent = () => JSON.parse(fetchMock.mock.calls[0][1].body);

it("asks an adult for a birth date only", async () => {
  open();
  typeBirthDate(bornYearsAgo(25));
  expect(screen.queryByRole("heading", { name: "ข้อมูลและคำยินยอมจากผู้ปกครอง" })).toBeNull();
  submit();
  await waitFor(() => expect(onSettled).toHaveBeenCalledWith(true));
  expect(sent()).toEqual({ dateOfBirth: bornYearsAgo(25) });
});

it("adds the parent part for someone 18 or under, and waits for all of it", async () => {
  open();
  typeBirthDate(bornYearsAgo(16));
  expect(screen.getByRole("heading", { name: "ข้อมูลและคำยินยอมจากผู้ปกครอง" })).toBeInTheDocument();
  submit();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.getByText("กรุณายืนยันการอนุญาตจากผู้ปกครอง")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/ความสัมพันธ์/), { target: { value: "แม่" } });
  fireEvent.change(screen.getByLabelText(/เบอร์โทรศัพท์/), { target: { value: "0800000000" } });
  fireEvent.click(screen.getByRole("checkbox"));
  submit();
  await waitFor(() => expect(onSettled).toHaveBeenCalledWith(true));
  expect(sent().guardian).toEqual({ relationship: "แม่", phone: "0800000000", approved: true });
});

it("asks only for the parent when the birth date is known", () => {
  open({ birthDate: false, guardian: true });
  expect(screen.queryByLabelText(/วันเกิด/, { selector: "input" })).toBeNull();
  expect(screen.getByText(CONSENT_COPY.titleGuardian)).toBeInTheDocument();
});

it("goes back with nothing sent on later and on Escape", () => {
  open();
  typeBirthDate(bornYearsAgo(25));
  fireEvent.click(screen.getByRole("button", { name: CONSENT_COPY.later }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  expect(onSettled).toHaveBeenCalledWith(false);
  expect(onSettled).not.toHaveBeenCalledWith(true);
  expect(fetchMock).not.toHaveBeenCalled();
});

it("stays open with the reason when the save fails", async () => {
  fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: CONSENT_COPY.saveErrors.save_failed }) });
  open();
  typeBirthDate(bornYearsAgo(25));
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(CONSENT_COPY.saveErrors.save_failed);
  expect(onSettled).not.toHaveBeenCalled();
});
