import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ShiftHighInterestForm } from "../ShiftHighInterestForm";

const answers: [string, string][] = [
  ["ชื่อ-นามสกุล", "ทดสอบ ระบบ"],
  ["ชื่อทีม", "ทีมทดสอบ"],
  ["เบอร์โทร", "081 234 5678"],
  ["LINE ID", "test.line"],
  ["ทำไมถึงสนใจ SHIFT High?", "อยากทำโปรเจกต์ต่อ"],
];

function fill() {
  for (const [label, value] of answers) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

const submit = () => fireEvent.click(screen.getByRole("button", { name: /ส่งข้อมูล|กำลังส่ง/ }));

let fetchMock: jest.Mock;

beforeEach(() => {
  window.requestAnimationFrame = () => 0;
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});

test("an empty form shows an error for all five answers and sends nothing", () => {
  render(<ShiftHighInterestForm />);
  submit();
  expect(screen.getAllByRole("alert")).toHaveLength(5);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("a double tap sends once, then the form becomes the thank-you", async () => {
  let respond: (value: unknown) => void = () => {};
  fetchMock.mockReturnValue(new Promise((resolve) => (respond = resolve)));
  render(<ShiftHighInterestForm />);
  fill();

  submit();
  submit();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "กำลังส่ง..." })).toBeDisabled();

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/shift/high-interest");
  expect(JSON.parse(init.body)).toMatchObject({ fullName: "ทดสอบ ระบบ", phone: "081 234 5678", lineId: "test.line" });

  respond({ ok: true, status: 200, json: async () => ({ ok: true }) });
  expect(await screen.findByRole("status")).toHaveTextContent("ได้รับข้อมูลแล้ว");
  // What happens next, then a way to send the details to the parent who pays.
  expect(screen.getByRole("status")).toHaveTextContent("ทีมส่ง QR PromptPay ให้ทาง LINE");
  expect(screen.getByRole("button", { name: "ส่งรายละเอียดให้ผู้ปกครองทาง LINE" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /ส่งข้อมูล/ })).toBeNull();
});

test("a failed send keeps the answers and a retry reuses the same id", async () => {
  fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ok: true }) });
  render(<ShiftHighInterestForm />);
  fill();

  submit();
  expect(await screen.findByText(/ส่งไม่สำเร็จ/)).toBeInTheDocument();
  expect(screen.getByLabelText("ชื่อทีม")).toHaveValue("ทีมทดสอบ");

  submit();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  const ids = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).id);
  expect(ids[0]).toBe(ids[1]);
  expect(await screen.findByRole("status")).toBeInTheDocument();
});

test("server field errors show next to the field", async () => {
  fetchMock.mockResolvedValue({
    ok: false,
    status: 422,
    json: async () => ({ fields: { phone: "เบอร์โทรดูไม่ถูกต้อง ลองใส่แบบ 0812345678" } }),
  });
  render(<ShiftHighInterestForm />);
  fill();
  submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("เบอร์โทรดูไม่ถูกต้อง");
  expect(screen.getByRole("button", { name: "ส่งข้อมูล" })).toBeEnabled();
});
