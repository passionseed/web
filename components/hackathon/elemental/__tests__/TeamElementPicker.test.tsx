import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TeamElementPicker } from "@/components/hackathon/elemental/TeamElementPicker";

const TOKEN = "a".repeat(32);

afterEach(() => {
  (global as { fetch?: unknown }).fetch = undefined;
});

it("shows the five elements when none is picked, and saves the confirmed one", async () => {
  const fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ state: "set", element: "fire" }) }));
  (global as { fetch?: unknown }).fetch = fetchMock;
  render(<TeamElementPicker token={TOKEN} element={null} />);
  expect(screen.getAllByRole("radio")).toHaveLength(5);
  fireEvent.click(screen.getByRole("radio", { name: "ไฟ" }));
  fireEvent.click(screen.getByRole("button", { name: /ยืนยันธาตุไฟ/ }));
  await waitFor(() => expect(screen.getByText("ทีมเลือกธาตุไฟแล้ว")).toBeInTheDocument());
  expect(fetchMock).toHaveBeenCalledWith(`/api/hackathon/elemental/${TOKEN}/team-element`, expect.objectContaining({ method: "POST" }));
  expect(screen.queryAllByRole("radio")).toHaveLength(0);
});

it("shows a teammate's earlier pick when the save says it was taken", async () => {
  (global as { fetch?: unknown }).fetch = jest.fn(async () => ({ ok: true, json: async () => ({ state: "taken", element: "water" }) }));
  render(<TeamElementPicker token={TOKEN} element={null} />);
  fireEvent.click(screen.getByRole("radio", { name: "ไฟ" }));
  fireEvent.click(screen.getByRole("button", { name: /ยืนยัน/ }));
  await waitFor(() => expect(screen.getByText("ทีมเลือกธาตุน้ำแล้ว")).toBeInTheDocument());
});

it("keeps the picker and says so when the save fails", async () => {
  (global as { fetch?: unknown }).fetch = jest.fn(async () => ({ ok: false, json: async () => ({ error: "x" }) }));
  render(<TeamElementPicker token={TOKEN} element={null} />);
  fireEvent.click(screen.getByRole("radio", { name: "ดิน" }));
  fireEvent.click(screen.getByRole("button", { name: /ยืนยัน/ }));
  await waitFor(() => expect(screen.getByText("บันทึกไม่สำเร็จ ลองอีกครั้ง")).toBeInTheDocument());
  expect(screen.getAllByRole("radio")).toHaveLength(5);
});

it("shows an element already picked, with no buttons", () => {
  render(<TeamElementPicker token={TOKEN} element="aether" />);
  expect(screen.getByText("ทีมเลือกธาตุอีเธอร์แล้ว")).toBeInTheDocument();
  expect(screen.queryAllByRole("radio")).toHaveLength(0);
});
