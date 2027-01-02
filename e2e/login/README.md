# Login browser checks (PS-377)

Run `pnpm test:login` from a clean worktree with Node 22+, pnpm and Playwright's Chromium headless shell installed. A machine without the browser needs `pnpm exec playwright install chromium --only-shell` once. For a single flow use e.g. `pnpm test:login --project mobile -g 'SHIFT join'`.

The first run creates a production build with local public settings. An ordinary build cannot be reused because Next embeds the Supabase URL in the browser bundle. The runner checks the build ID and Git revision before reusing it. Local app edits force a fresh build. Like any local Next build, this can fetch build dependencies such as fonts. Run a normal build again before using this worktree for anything else that needs production output.

The suite starts two disposable listeners on 127.0.0.1, ports 38171 (Next) and 38172 (fixtures). Both ports must be free. Playwright stops them at the end. No CI changes are needed. A separate CI job could install the headless shell and run the same command without project secrets.

## What the suite trusts

- The runner refuses non-local Supabase URLs. It constructs a fresh environment, masks keys from all root dotenv files and supplies only test values. The Node preload blocks outbound TCP and fetch outside the two test origins. It captures Resend mail locally and supplies an empty owner storage fixture. Unavailable object listings can log blocked TCP errors. No uploads are required to log in.
- Chromium uses a closed proxy for everything except these two listeners, disables external name resolution and blocks service workers and WebSockets. The browser opens the real provider buttons, the local Auth service redirects, the app exchanges a one-use code with PKCE and the server checks the resulting cookie. The Apple case starts with an existing local session. Native Apple login, actual provider behavior, delivery, guild memberships, database policies and rate limits are outside this suite.
- The app opens as localhost because Next normalizes absolute route redirects to that host. The owner test checks the generated email URL before opening its path and query on localhost. Password reset stays on the configured 127.0.0.1 origin throughout.
- Users, email addresses and mutable application records are unique per test. The fixtures model current terms acceptance separately from onboarding. Tests check the destination and visible state, reload successful pages, then probe the session on a server-rendered page. Participant, mentor and owner sessions are separate from the PassionSeed session.
- Playwright counts expected failures in its green total. The last two lines separate them by project. Each known issue verifies the observed failure first. A different failure stays red. The birth date and parent ask has its own file, `consent.e2e.ts`. When a fix lands, remove the relevant `known(...)` marker and retain the desired assertion. The `.e2e.ts` suffix keeps Jest discovery unchanged.
