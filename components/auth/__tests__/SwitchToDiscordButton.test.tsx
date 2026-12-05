import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { createClient } from "@/utils/supabase/client";

import { SwitchToDiscordButton } from "../SwitchToDiscordButton";

jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));

describe("SwitchToDiscordButton", () => {
  it("signs this browser out, then signs in with Discord and comes back to next", async () => {
    const calls: string[] = [];
    const signOut = jest.fn(async () => {
      calls.push("signOut");
      return { error: null };
    });
    const signInWithOAuth = jest.fn(async () => {
      calls.push("signIn");
      return { error: null };
    });
    (createClient as jest.Mock).mockReturnValue({ auth: { signOut, signInWithOAuth } });

    render(<SwitchToDiscordButton next="/whiteboard/abc?focus=f1" scopes="identify email" />);
    fireEvent.click(screen.getByRole("button", { name: "ออกจากบัญชีนี้ แล้วเข้าด้วย Discord" }));

    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalled());
    expect(calls).toEqual(["signOut", "signIn"]);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    const options = (signInWithOAuth.mock.calls[0] as unknown as [{ provider: string; options: { redirectTo: string; scopes: string; queryParams: object } }])[0];
    expect(options.provider).toBe("discord");
    expect(options.options.scopes).toBe("identify email");
    expect(options.options.queryParams).toEqual({ prompt: "consent" });
    expect(new URL(options.options.redirectTo).searchParams.get("next")).toBe("/whiteboard/abc?focus=f1");
  });

  it("says so when Discord can't open", async () => {
    (createClient as jest.Mock).mockReturnValue({
      auth: { signOut: jest.fn(async () => ({ error: null })), signInWithOAuth: jest.fn(async () => ({ error: { message: "nope" } })) },
    });
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    render(<SwitchToDiscordButton next="/" />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("เปิด Discord ไม่สำเร็จ");
  });
});
