import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { SignedInChoice } from "@/components/auth/SignedInChoice";
import { LoginForm } from "@/components/login-form";
import { LOGIN_COPY, LOGIN_REASON_COPY, PASSWORD_COPY } from "@/lib/auth/loginCopy";

const auth = { signInWithOAuth: jest.fn(), signInWithPassword: jest.fn(), signOut: jest.fn(), getSession: jest.fn() };
const mockGoTo = jest.fn();
jest.mock("@/utils/supabase/client", () => ({ createClient: () => ({ auth }) }));
jest.mock("@/lib/auth/goTo", () => ({ goTo: (path: string) => mockGoTo(path) }));
jest.mock("@/lib/i18n/language-context", () => ({ useLanguage: () => ({ language: "th" }) }));
jest.mock("@icons-pack/react-simple-icons", () => ({ SiGoogle: () => null, SiDiscord: () => null }));

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const NEXT = "/shift-high/team?a=1";
const NEXT_PARAM = encodeURIComponent(NEXT);

beforeEach(() => {
  window.localStorage.clear();
  document.cookie = "ps_login_next=; Max-Age=0; Path=/";
});

describe("email and password", () => {
  function signIn() {
    render(<LoginForm next={NEXT} />);
    fireEvent.click(button(LOGIN_COPY.email.open));
    fireEvent.change(screen.getByLabelText("อีเมล"), { target: { value: " somchart@example.com " } });
    fireEvent.change(screen.getByLabelText("รหัสผ่าน"), { target: { value: "secret-1" } });
    fireEvent.click(button("เข้าสู่ระบบ"));
  }

  it("opens and closes in place", () => {
    render(<LoginForm next={NEXT} />);
    const toggle = button(LOGIN_COPY.email.open);
    const panel = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("inert");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(panel).not.toHaveAttribute("inert");
    fireEvent.click(toggle);
    expect(panel).toHaveAttribute("inert");
  });

  it("goes back through /login, which applies the shared rule, with next kept", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: null });
    signIn();
    await waitFor(() => expect(mockGoTo).toHaveBeenCalledWith(`/login?next=${NEXT_PARAM}`));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "somchart@example.com", password: "secret-1" });
  });

  it.each([
    ["a wrong password or unknown email", { status: 400, code: "invalid_credentials" }, LOGIN_COPY.email.wrong],
    ["an unconfirmed email", { status: 400, code: "email_not_confirmed" }, LOGIN_COPY.email.wrong],
    ["a rate limit", { status: 429, code: "over_request_rate_limit" }, LOGIN_COPY.email.busy],
    ["no network", { status: 0, name: "AuthRetryableFetchError" }, LOGIN_COPY.email.offline],
  ])("explains %s and lets people try again", async (_, error, words) => {
    auth.signInWithPassword.mockResolvedValue({ error });
    signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(mockGoTo).not.toHaveBeenCalled();
    for (const each of screen.getAllByRole("button")) expect(each).toBeEnabled();
  });

  it("survives a thrown network error", async () => {
    auth.signInWithPassword.mockRejectedValue(new TypeError("Failed to fetch"));
    signIn();
    expect(await screen.findByRole("alert")).toHaveTextContent(LOGIN_COPY.email.offline);
  });

  it("stops every button while it works", async () => {
    auth.signInWithPassword.mockReturnValue(new Promise(() => {}));
    signIn();
    await waitFor(() => screen.getAllByRole("button").forEach((each) => expect(each).toBeDisabled()));
  });

  it("carries next to the reset page", () => {
    render(<LoginForm next={NEXT} />);
    expect(screen.getByRole("link", { name: LOGIN_COPY.email.forgot })).toHaveAttribute("href", `/forgot-password?next=${NEXT_PARAM}`);
  });
});

describe("the provider buttons", () => {
  it("remember next for a failure that comes back without it", async () => {
    auth.signInWithOAuth.mockReturnValue(new Promise(() => {}));
    render(<LoginForm next={NEXT} />);
    fireEvent.click(button("เข้าสู่ระบบด้วย Google"));
    await waitFor(() => expect(document.cookie).toContain(`ps_login_next=${NEXT_PARAM}`));
    expect(auth.signInWithOAuth.mock.calls[0][0].options.queryParams).toBeUndefined();
  });

  it.each([["Google", "select_account"], ["Discord", "consent"]])("make %s ask which account after a switch", async (name, prompt) => {
    auth.signInWithOAuth.mockReturnValue(new Promise(() => {}));
    render(<LoginForm next={NEXT} choose />);
    fireEvent.click(button(`เข้าสู่ระบบด้วย ${name}`));
    await waitFor(() => expect(auth.signInWithOAuth.mock.calls[0][0].options.queryParams).toEqual({ prompt }));
  });

  it("work as a plain form before React is running", () => {
    render(<LoginForm next={NEXT} choose />);
    const google = button("เข้าสู่ระบบด้วย Google") as HTMLButtonElement;
    expect([google.type, google.name, google.value]).toEqual(["submit", "provider", "google"]);
    expect(google.form).toHaveAttribute("method", "post");
    expect(google.form).toHaveAttribute("action", "/auth/start");
    expect(Object.fromEntries(new FormData(google.form!))).toEqual({ next: NEXT, choose: "1" });
  });

  it("handle the tap themselves once React runs, and recover when Back restores the page", async () => {
    auth.signInWithOAuth.mockReturnValue(new Promise(() => {}));
    const sent = jest.fn((event: Event) => event.preventDefault());
    document.addEventListener("submit", sent);
    render(<LoginForm next={NEXT} />);
    fireEvent.click(button("เข้าสู่ระบบด้วย Discord"));
    await waitFor(() => expect(button(/Discord/)).toBeDisabled());
    expect(sent).not.toHaveBeenCalled();
    document.removeEventListener("submit", sent);
    fireEvent(window, Object.assign(new Event("pageshow"), { persisted: true }));
    expect(button(/^เข้าสู่ระบบด้วย Discord/)).toBeEnabled();
  });

  it("never send an outside next to the callback", async () => {
    auth.signInWithOAuth.mockReturnValue(new Promise(() => {}));
    render(<LoginForm next="//evil.invalid" />);
    fireEvent.click(button("เข้าสู่ระบบด้วย Google"));
    await waitFor(() => expect(auth.signInWithOAuth).toHaveBeenCalled());
    expect(new URL(auth.signInWithOAuth.mock.calls[0][0].options.redirectTo).searchParams.get("next")).toBe("/");
  });

  it("say why the last try did not finish", () => {
    render(<LoginForm next={NEXT} reason="cancelled" />);
    expect(screen.getByRole("alert")).toHaveTextContent(LOGIN_REASON_COPY.cancelled);
  });
});

describe("inside an app's browser", () => {
  const writeText = jest.fn();
  beforeEach(() => Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true }));

  it("shows nothing new in a real browser", () => {
    render(<LoginForm next={NEXT} />);
    expect(screen.queryByRole("button", { name: LOGIN_COPY.inApp.copy })).toBeNull();
    expect(screen.queryByRole("link", { name: LOGIN_COPY.inApp.open })).toBeNull();
    expect(button("เข้าสู่ระบบด้วย Google")).toBeEnabled();
  });

  it("opens LINE's page outside, with next, and hides Google", () => {
    render(<LoginForm next={NEXT} inApp="line" />);
    expect(screen.getByRole("link", { name: LOGIN_COPY.inApp.open })).toHaveAttribute("href", `/login?openExternalBrowser=1&next=${NEXT_PARAM}`);
    expect(screen.getByText(LOGIN_COPY.inApp.googleBlocked("LINE"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
    expect(button("เข้าสู่ระบบด้วย Discord")).toBeEnabled();
  });

  it("offers the copy button once LINE has ignored the way out", () => {
    render(<LoginForm next={NEXT} inApp="line" triedBrowser />);
    expect(screen.queryByRole("link", { name: LOGIN_COPY.inApp.open })).toBeNull();
    expect(button(LOGIN_COPY.inApp.copy)).toBeEnabled();
  });

  it.each(["instagram", "facebook", "messenger"] as const)("copies the full login address in %s", async (app) => {
    writeText.mockResolvedValue(undefined);
    render(<LoginForm next={NEXT} inApp={app} />);
    fireEvent.click(button(LOGIN_COPY.inApp.copy));
    expect(await screen.findByText(LOGIN_COPY.inApp.copied)).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/login?next=${NEXT_PARAM}`);
  });

  it("shows the address when the app blocks copying", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<LoginForm next={NEXT} inApp="instagram" />);
    fireEvent.click(button(LOGIN_COPY.inApp.copy));
    expect(await screen.findByLabelText(LOGIN_COPY.inApp.address)).toHaveValue(`${window.location.origin}/login?next=${NEXT_PARAM}`);
  });
});

describe("someone is already signed in", () => {
  const show = () => render(<SignedInChoice next={NEXT} hint="so•••" reason={null} />);

  it("signs nobody out until the button is pressed", () => {
    show();
    expect(screen.getByText("บัญชี so•••")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: LOGIN_COPY.switchAccount.stay })).toHaveAttribute("href", `/login?next=${NEXT_PARAM}`);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("signs out this browser only, then shows the buttons with next", async () => {
    auth.signOut.mockResolvedValue({ error: null });
    auth.getSession.mockResolvedValue({ data: { session: null } });
    show();
    fireEvent.click(button(LOGIN_COPY.switchAccount.other));
    await waitFor(() => expect(mockGoTo).toHaveBeenCalledWith(`/login?switch=1&next=${NEXT_PARAM}`));
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("says so when the session is still there", async () => {
    auth.signOut.mockRejectedValue(new Error("offline"));
    auth.getSession.mockResolvedValue({ data: { session: {} } });
    show();
    fireEvent.click(button(LOGIN_COPY.switchAccount.other));
    expect(await screen.findByRole("alert")).toHaveTextContent(LOGIN_COPY.switchAccount.failed);
    expect(mockGoTo).not.toHaveBeenCalled();
  });
});

describe("the password pages", () => {
  const fetchMock = jest.fn();
  const answer = (status: number, body: unknown) => fetchMock.mockResolvedValue({ ok: status < 400, status, json: async () => body });
  beforeEach(() => void (global.fetch = fetchMock as never));

  it("ask with next, and never say whether the email exists", async () => {
    answer(200, { ok: true });
    render(<ForgotPasswordForm next={NEXT} />);
    fireEvent.change(screen.getByLabelText("อีเมล"), { target: { value: "somchart@example.com" } });
    await act(async () => void fireEvent.click(button("ส่งลิงก์รีเซ็ต")));
    expect(screen.getByRole("status")).toHaveTextContent(PASSWORD_COPY.th.sent);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "somchart@example.com", next: NEXT });
    expect(screen.getByRole("link")).toHaveAttribute("href", `/login?next=${NEXT_PARAM}`);
  });

  function fill(password: string, again = password) {
    render(<ResetPasswordForm account={{ hint: "so•••" }} next={NEXT} />);
    fireEvent.change(screen.getByLabelText("รหัสผ่านใหม่"), { target: { value: password } });
    fireEvent.change(screen.getByLabelText("ยืนยันรหัสผ่าน"), { target: { value: again } });
    return act(async () => void fireEvent.click(button("รีเซ็ตรหัสผ่าน")));
  }

  it("offer a new link, with next, and no form when the link is dead", () => {
    render(<ResetPasswordForm account={null} next={NEXT} />);
    expect(screen.getByRole("heading")).toHaveTextContent(PASSWORD_COPY.th.deadTitle);
    expect(screen.getByRole("link", { name: PASSWORD_COPY.th.askAgain })).toHaveAttribute("href", `/forgot-password?next=${NEXT_PARAM}`);
    expect(document.querySelector("input")).toBeNull();
  });

  it("go on to the page people came for after saving", async () => {
    answer(200, { ok: true });
    await fill("long-enough-1");
    expect(mockGoTo).toHaveBeenCalledWith(`/login?next=${NEXT_PARAM}`);
  });

  it("check the two passwords match before asking", async () => {
    await fill("long-enough-1", "long-enough-2");
    expect(screen.getByRole("alert")).toHaveTextContent("รหัสผ่านไม่ตรงกัน");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["weak", "same", "busy", "offline"] as const)("explain %s", async (error) => {
    answer(422, { error });
    await fill("long-enough-1");
    expect(screen.getByRole("alert")).toHaveTextContent(PASSWORD_COPY.th[error]);
  });

  it("swap the form for a new link when the server refuses the session", async () => {
    answer(403, { error: "link" });
    await fill("long-enough-1");
    expect(screen.getByRole("link", { name: PASSWORD_COPY.th.askAgain })).toBeInTheDocument();
  });
});
