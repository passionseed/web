import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { prepareElementalDiscordLink } from "@/app/hackathon/join/[token]/discord-actions";
import { createClient } from "@/utils/supabase/client";

import { DiscordOutcomeNote, USE_THIS_DISCORD_LABEL } from "../PaidAccount";

jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));
jest.mock("@/app/hackathon/join/[token]/discord-actions", () => ({ prepareElementalDiscordLink: jest.fn() }));

const links = { line: null, discord: "https://discord.gg/x" };
const token = "0123456789abcdef0123456789abcdef";

describe("DiscordOutcomeNote: Discord on another account", () => {
  it("signs in with that Discord (never links), so the callback attaches it to this sign-up", async () => {
    (prepareElementalDiscordLink as jest.Mock).mockResolvedValue({ ok: true });
    const linkIdentity = jest.fn();
    const signInWithOAuth = jest.fn(async () => ({ error: null }));
    (createClient as jest.Mock).mockReturnValue({ auth: { getUser: jest.fn(), linkIdentity, signInWithOAuth } });

    render(<DiscordOutcomeNote links={links} discordOutcome="identity_taken" token={token} />);
    expect(screen.queryByText("หรือเข้าด้วยลิงก์เชิญ")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: USE_THIS_DISCORD_LABEL }));

    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalled());
    expect(prepareElementalDiscordLink).toHaveBeenCalledWith(token);
    expect(linkIdentity).not.toHaveBeenCalled();
  });

  it("shows no button without a token", () => {
    render(<DiscordOutcomeNote links={links} discordOutcome="identity_taken" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
