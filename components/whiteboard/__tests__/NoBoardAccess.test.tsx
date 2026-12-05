import { render, screen } from "@testing-library/react";

import { NoBoardAccess } from "../NoBoardAccess";

jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));

it("says which account is signed in and offers Discord instead of a 404", () => {
  render(<NoBoardAccess email="student@gmail.com" next="/whiteboard/abc" />);
  expect(screen.getByRole("heading", { name: "บัญชีนี้เปิดบอร์ดนี้ไม่ได้" })).toBeInTheDocument();
  expect(screen.getByText("student@gmail.com")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "ออกจากบัญชีนี้ แล้วเข้าด้วย Discord" })).toBeInTheDocument();
});
