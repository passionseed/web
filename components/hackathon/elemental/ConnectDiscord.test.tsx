import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { prepareElementalDiscordLink } from "@/app/hackathon/join/[token]/discord-actions";

import { ConnectDiscord, OWNER_SESSION_COPY } from "./ConnectDiscord";

const getUser = jest.fn();
const linkIdentity = jest.fn();
const signInWithOAuth = jest.fn();
jest.mock("@/utils/supabase/client", () => ({
  createClient: () => ({ auth: { getUser, linkIdentity, signInWithOAuth } }),
}));
jest.mock("@/app/hackathon/join/[token]/discord-actions", () => ({ prepareElementalDiscordLink: jest.fn() }));

const token = "0123456789abcdef0123456789abcdef";
const props = { token, className: "", style: {} };
// An email-code account with no Discord yet: the press links Discord to it.
const emailOwner = { id: "owner", identities: [{ provider: "email" }] };

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  (prepareElementalDiscordLink as jest.Mock).mockResolvedValue({ ok: true });
  getUser.mockResolvedValue({ data: { user: emailOwner } });
  // linkIdentity and signInWithOAuth leave the page on success; Supabase refuses on Discord's return trip.
  linkIdentity.mockResolvedValue({ error: null });
  signInWithOAuth.mockResolvedValue({ error: null });
});

/** The owner presses "connect" on the home, Discord says the identity is taken, and the page comes back. */
async function pressLinkThenComeBack() {
  const home = render(<ConnectDiscord {...props} link />);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(linkIdentity).toHaveBeenCalledTimes(1));
  home.unmount();
  return render(<ConnectDiscord {...props} retryAfterLink />);
}

it("signs in with Discord once, on its own, right after the owner's link was refused", async () => {
  await pressLinkThenComeBack();

  await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
  // The server checks again that the sign-up's own account is signed in, and issues a fresh state.
  expect(prepareElementalDiscordLink).toHaveBeenCalledTimes(2);
  expect(linkIdentity).toHaveBeenCalledTimes(1);
  const request = signInWithOAuth.mock.calls[0][0];
  expect(request.provider).toBe("discord");
  expect(request.options.scopes).toBe("identify,email,guilds.join");
  expect(request.options.queryParams).toEqual({ prompt: "consent" });
  expect(new URL(request.options.redirectTo).searchParams.get("next")).toBe(`/hackathon/join/${token}`);
});

it("never retries on its own a second time (the retry fails too, or the page reloads)", async () => {
  const back = await pressLinkThenComeBack();
  await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
  back.unmount();

  render(<ConnectDiscord {...props} retryAfterLink />);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(signInWithOAuth).toHaveBeenCalledTimes(1);
  // The student can still press it.
  expect(screen.getByRole("button")).toBeEnabled();
});

it("does nothing on its own without a press in this browser (someone else's link to the page)", async () => {
  render(<ConnectDiscord {...props} retryAfterLink />);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(prepareElementalDiscordLink).not.toHaveBeenCalled();
  expect(signInWithOAuth).not.toHaveBeenCalled();
});

it("says in Thai what to do when the retry finds the owner signed out", async () => {
  linkIdentity.mockResolvedValueOnce({ error: null });
  const home = render(<ConnectDiscord {...props} link />);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(linkIdentity).toHaveBeenCalledTimes(1));
  home.unmount();
  (prepareElementalDiscordLink as jest.Mock).mockResolvedValueOnce({ ok: false, reason: "owner_session" });

  render(<ConnectDiscord {...props} retryAfterLink />);

  await screen.findByText(OWNER_SESSION_COPY);
  expect(signInWithOAuth).not.toHaveBeenCalled();
});

it("says in Thai that Discord didn't open when the retry can't start", async () => {
  signInWithOAuth.mockResolvedValueOnce({ error: { message: "network" } });
  jest.spyOn(console, "error").mockImplementation(() => {});

  await pressLinkThenComeBack();

  await screen.findByText("เปิด Discord ไม่สำเร็จ ลองอีกครั้ง หรือทักไลน์ทีมงาน");
});

it("leaves no retry behind when linking fell back to a plain sign-in", async () => {
  linkIdentity.mockResolvedValueOnce({ error: { message: "manual linking is disabled" } });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const home = render(<ConnectDiscord {...props} link />);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
  home.unmount();

  render(<ConnectDiscord {...props} retryAfterLink />);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(signInWithOAuth).toHaveBeenCalledTimes(1);
});
