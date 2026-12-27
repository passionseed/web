# Spike: running passionseed.org on Cloudflare Workers (OpenNext)

Date: 2026-12-21. Branch `proto/cf-spike`. Not a migration: nothing was deployed,
no Cloudflare account was used, and Vercel behaviour is unchanged.

**Short answer:** the app builds with `@opennextjs/cloudflare` after one stub, and
pages render in local `workerd`, but the server bundle is about **25 MiB
compressed**, 2.5 times the 10 MiB paid Worker limit. As one Worker it cannot be
deployed. Everything else on the list is fixable work.

## What was tried

| Item | Value |
|---|---|
| Next.js | 16.4.6 |
| `@opennextjs/cloudflare` | 1.21.2 (`@opennextjs/aws` 4.3.1) |
| `wrangler` | 4.176.0 |
| Config | `open-next.config.ts` (defaults, no R2 cache), `wrangler.jsonc` (`nodejs_compat`, `global_fetch_strictly_public`) |
| Build env | CI placeholders: `NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key` |
| Build time | about 4 minutes on an M-series Mac (Next build plus OpenNext bundle) |
| Routes | 1,170 routes, 950 dynamic, 441 API; 3,741 server SSR chunks |

To reproduce:

```bash
CF_SPIKE=1 NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key \
pnpm exec opennextjs-cloudflare build
# .dev.vars with the same placeholders, then:
pnpm exec wrangler dev --port 8799
```

`CF_SPIKE=1` turns on the only code-path change: `next.config.mjs` aliases `sharp`
to `lib/cf-spike/sharp-stub.js`. Vercel, CI and CSII never set it.

### Build attempts

1. **Fails.** The Next build passes (including the Node `proxy.ts`, which OpenNext
   bundles with `WARN Node.js middleware support is experimental in cloudflare, and
   not officially maintained by OpenNext maintainers`). The OpenNext esbuild step
   then stops: `ERROR: Could not resolve "sharp-53c8973c1ffa01dc"` (Turbopack's
   hashed external for `sharp`). It also warns for every `@napi-rs/canvas` binary:
   `Native addon ... is not supported on Workers, requiring it throws at runtime.`
2. **Builds** after aliasing `sharp` to a stub that throws. `Worker saved in
   .open-next/worker.js`.

### Bundle size

| File | Raw | gzip -9 |
|---|---|---|
| `.open-next/server-functions/default/handler.mjs` | 103.3 MB | 25.6 MB |
| same, minified with esbuild | | 25.2 MB |
| `.open-next/middleware/handler.mjs` | 1.27 MB | 0.24 MB |

Limit: 3 MiB (free) or 10 MiB (paid), compressed. No single dependency explains
it: the largest chunk (13 MB of `googleapis`) gzips to 0.5 MB. The size comes from
breadth, 950 dynamic routes in one server function. Not measured on Cloudflare,
but a 100 MB script also puts the 1 second Worker startup limit at risk (the first
local request to `/` took 10 s while `workerd` loaded the script).

The size was measured with gzip, not with `wrangler deploy --dry-run`, to keep to
the no-deploy rule.

### Local `wrangler dev` results

| Request | Result | Note |
|---|---|---|
| `GET /` | 200, 92 KB | Supabase calls fail (placeholder host) and are handled |
| `GET /robots.txt` | 200 | |
| `GET /login`, `GET /hackathon/elemental` | 200 | `/hackathon/elemental` logs a canvas load error but renders |
| `GET /api/cron/brain-sync` (Node route) | 401 | Route ran its own auth check |
| `GET /api/version` (edge route) | 500 | `TypeError: Cannot read properties of undefined (reading 'default')`. Same for `/api/check-node`, `/api/tcas/categories` |
| `GET /api/version` with `runtime = "edge"` removed | 200 | Rebuilt to confirm; change reverted |
| `GET /c/test/image/png`, `GET /hackathon/island/png` | 500 | `Failed to load external module @napi-rs/canvas-8f7939dfb1ff73e5: Cannot find native binding` |
| `GET /whiteboard/join/abc/opengraph-image` (sharp + fonts) | 500 | `no such file or directory, readAll '/bundle/lib/og/fonts/Tiny5-Regular.ttf'` |
| `POST /api/admin/x` from another origin | 403 | Node `proxy.ts` runs |
| `GET /?error_code=x` | 307 to `/auth/auth-code-error` | Node `proxy.ts` runs |
| `GET /hackathon/elemental?ab=a` | 307, sets `el_ab` cookie | Node `proxy.ts` runs |

Signed-in session refresh (`utils/supabase/proxy.ts` `updateSession`) was not
tested: it needs a real Supabase project.

## Blockers

| # | Blocker | Evidence | Fix | Hours |
|---|---|---|---|---|
| 1 | **Worker too large (hard wall)** | 25.2 MiB compressed vs 10 MiB paid limit | Split into several Workers or Next apps by area (public site, signed-in app, admin and hackathon tools) behind a routing Worker, or keep heavy areas on Vercel. OpenNext has no built-in split for Cloudflare | 60 to 120, uncertain it reaches the limit |
| 2 | Next version outside adapter support | `@opennextjs/cloudflare@1.21.2` peer range `>=15.5.31 <16 \|\| >=16.5.2`; repo is 16.4.6 | Upgrade Next to 16.5.x (16.5.3 is current) | 2 to 4 |
| 3 | `sharp` (native) | Build fails until stubbed. 10 files: `lib/og/whiteboard.tsx` (board thumbnail in OG image), `app/api/hackathon/gallery/upload-image`, `app/api/whiteboards/[id]/files/[fileId]` (image resize), `lib/storage/image-processor.ts`, `lib/hackathon/image-analysis.ts`, `lib/supabase/elemental-demo-day-letters.ts`, `lib/supabase/elemental-demo-day-rsvp.ts`, `lib/supabase/shift-quests/evidence.ts` (evidence photos), `lib/hackathon/elemental/share-poster.tsx`, `components/shift/poster/shift3-stories/render-horizon.mjs` (script) | Cloudflare Images binding or a WASM image library | 12 to 20 |
| 4 | `@napi-rs/canvas` (native) | Builds, 500 at runtime. 8 files: `lib/shift-round/certificate/render.ts` (SHIFT certificates), `lib/og/elemental-hackathon.ts`, `lib/og/elemental-quiz.ts`, `lib/og/elemental-certificate.ts`, `components/hackathon/elemental/island/picture.ts`, `lib/elemental/island/names.ts`, `lib/hackathon/elemental/demo-day-letter-pdf.ts`, `lib/hackathon/elemental/certificate-motion.ts` | Rewrite on `next/og` (satori + resvg WASM) or a WASM canvas, or keep a small Node image service | 20 to 40 |
| 5 | Files read from disk at runtime | 500 on `/bundle/lib/og/fonts/...`. `outputFileTracingIncludes` does nothing on Workers. 14 files, including `lib/og/*`, `lib/radar-guides/registry.server.ts`, `lib/hackathon/elemental/schools.ts`, `lib/hackathon/phase-specs/index.ts`, `app/projectseed/safeguarding/page.tsx`, `app/api/admin/hackathon/grade/route.ts` | Import JSON as modules; load fonts and images from static assets with `fetch` | 6 to 10 |
| 6 | Edge runtime routes | 500 as above; 200 once `runtime = "edge"` is removed. 7 files: `app/api/{music/process,check-node,spotify/search,version,tcas/projection,tcas/categories,hero-galaxy}/route.ts` | Delete the `runtime` export (Next 16 deprecates edge anyway) | 1 |
| 7 | `pg` pool and `@vercel/functions` | `lib/supabase/shift-quests/db.ts` uses `attachDatabasePool` (Vercel only) and a shared pool. Used by the SHIFT High Island server actions and two crons. Workers cannot share a socket across requests. Not run (needs a database) | Hyperdrive plus a client per request | 4 to 8 |
| 8 | Vercel crons | 9 crons in `vercel.json` (one every 10 minutes) | Custom worker entry with `scheduled()` and `triggers.crons`, calling each route with `CRON_SECRET` | 3 to 5 |
| 9 | `maxDuration` | 22 routes: 16 at 60 s, 3 at 30 s, 3 at 300 s (`cron/shift-canvas-snapshots`, `shift/canvases/chat`, `shift/canvases/snapshot`) | Workers have no wall-clock limit while the client waits, but CPU time defaults to 30 s (up to 5 min). Check the three 300 s routes | 2 to 4 |
| 10 | Cache and revalidation | 46 files use `revalidateTag`, `revalidatePath`, `unstable_cache` or `use cache`; 15 export `revalidate`. Default config has no persistent cache | R2 incremental cache plus a Durable Object or D1 tag cache | 4 to 8 |
| 11 | Env files copied into the bundle | OpenNext copied `.env` and `.env.production` into `.open-next/server-functions/default/` and generated `.open-next/cloudflare/next-env.mjs` from them (all ignored by git here) | Build in CI with no `.env*` files; set Worker secrets | 2 |
| 12 | Node `proxy.ts` | Works locally (403, redirects, cookie), but OpenNext calls Node middleware support experimental and unmaintained | Accept the risk or move `proxy.ts` to edge-safe code | 0 to 4, plus risk |
| 13 | Vercel-only extras | `@vercel/analytics` in `components/analytics/RedactedAnalytics.tsx`; `after()` in 27 files (OpenNext maps it to `waitUntil`, not tested) | Swap analytics for Cloudflare Web Analytics; spot-test `after()` | 2 to 3 |

**Total:** about 60 to 110 hours for blockers 2 to 13, plus 60 to 120 hours to split
the app for blocker 1. Roughly 120 to 230 hours, with blocker 1 the uncertain part.

## Verdict

Not a port, a re-architecture. The code-level problems (native image libraries,
disk reads, edge routes, crons, `pg`) are ordinary work, about two to three weeks
for one person. The bundle size is not: one Worker cannot hold 950 dynamic routes,
so moving to Cloudflare means splitting the app into several deployable pieces
first. Unless Vercel cost or limits force it, stay on Vercel and keep Cloudflare as
the CDN in front. If a move is ever wanted, start with a self-contained area
(the public marketing pages) as its own Worker and measure again.

## Files in this spike

- `open-next.config.ts`, `wrangler.jsonc`: adapter config, never deployed.
- `lib/cf-spike/sharp-stub.js` and the `CF_SPIKE` alias in `next.config.mjs`.
- `.gitignore`: `.open-next/`, `.wrangler/`, `.dev.vars*`.
- `package.json`: `@opennextjs/cloudflare` and `wrangler` as devDependencies.
