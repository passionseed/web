# Public site checks

All checks read `PUBLIC_ROUTES` from `lib/site/public-routes.ts`. The Jest check follows imports from each page and its layouts, then renders the app shell with that pathname. It needs no server.

```sh
pnpm exec jest --no-watchman __tests__/site
```

The browser checks need Playwright's Chromium and WebKit binaries. Run `pnpm dev` in another terminal for localhost:3000, or set `BASE_URL` to a CSII preview that the headless browser can reach.

```sh
# For https://pr-<n>.passionseed.org, substitute the PR number.
export BASE_URL=https://pr-763.passionseed.org
# Previews have no database: check the gallery on its sample-data pages.
export SITE_CHECK_GALLERY=demo
pnpm check:chrome
pnpm check:scroll
pnpm check:sheet
unset BASE_URL
```

All three support `--only home,about`. Each phone visit waits for load plus 3.5 seconds. The gallery project uses the first project link. A missing link or Next.js error page fails the check.

| Command | What to read |
| --- | --- |
| `check:chrome` | Counts shared markers, extra footers, explicit banner and contentinfo roles, and wide fixed or sticky elements at the top. |
| `check:scroll` | Defaults to `--engine both --runs 3`. Choose `chromium` (4× CPU slowdown) or `webkit` (native speed). The table shows median p95 and median worst in ms, and total frames over 50 ms. A median above 20 ms or 50 ms respectively fails. Per-run data goes to `output/site-check/scroll.json`. |
| `check:sheet` | Compare `output/site-check/first-screens.png` and `contact-sheet.png` (first 4000 CSS pixels). Failed pages get labelled error tiles. |

For timings use a production preview on an idle machine. A single run is a smoke test.

Pages with a live WebGL scene (the /login planet): headless Chromium draws WebGL with SwiftShader, on the throttled CPU, so those pages fail by default (about 50 ms a frame). A phone draws it on its GPU. `SITE_CHECK_GPU=1` runs Chromium on this Mac's GPU (Metal) for a phone-like number; report both.
