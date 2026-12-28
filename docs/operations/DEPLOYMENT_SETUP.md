# Web deployment

| Trigger | Environment |
| --- | --- |
| Any open PR from a PassionSeed branch, drafts included | Private CSII preview for its latest commit |
| Merge to `main` | [Private CSII staging](https://staging.passionseed.org) |
| Maintainer runs the release command with the staged SHA | Production on Vercel |

CSII checks GitHub every 15 seconds and starts a build as soon as `main` or a
PR has a new commit, the way Vercel and Cloudflare Pages do: no label needed.
Staging builds on its own worker and never waits for a preview; one preview
builds beside it, most recently pushed first. A push to a PR whose previous
commit is still building cancels that build. A merge is usually live on staging
about two minutes later. A slot that already serves a commit is not rebuilt, and
a build that fails is retried after 15 minutes or on the next commit, whichever
comes first. A preview lives at `https://pr-<number>.passionseed.org`, for example
`https://pr-500.passionseed.org`. The same preview also answers on the team
tailnet at `https://shift-high-preview.lion-yo.ts.net:<20000 + number>`. Failed
builds leave the last healthy deployment available.

### Login and data

Like Vercel previews, staging and every preview use **production Supabase**
with its public URL and anon key, so you can sign in and see real data. Sign-in
returns to the preview you started on (`/auth/callback` reads the forwarded
host). Each preview's address keeps its own login cookie; the passionseed.org
session is never shared with it.

Previews get only those two public values. Every PR's code runs with them, so
no server secret (the service-role key, Discord or payment tokens) reaches a
build. Anything that needs one, such as admin pages that use the service-role
client, scheduled jobs and webhooks, does not work on staging or previews.
Anyone who signs in to a preview gives that PR's code their real session, so
sign in only to previews of PRs you trust. Only people with push access to
this repository can make one.

The values live in `~/passionseed/web-deploy/app.env` on CSII (mode 600):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<the publishable key production uses>
```

`sync.py` ignores every other key, and logs it once. The values are compiled
into each build, so after changing `app.env` every slot rebuilds once on its
own. Delete the file to go back to placeholders: public pages work and login
does not.

Supabase must allow the preview addresses as sign-in redirects. In the
Supabase dashboard, Authentication → URL Configuration → Redirect URLs, add:

- `https://staging.passionseed.org/**`
- `https://pr-*.passionseed.org/**`

Without them, Supabase sends people back to production after they sign in.

### What a PR shows

Like a Vercel preview, each commit reports its progress on GitHub as it happens:

- **A comment** that CSII keeps up to date: queued, then building, then the
  link. If the build fails, it shows the last lines of the build log, and the
  previous preview stays up.
- **A `CSII preview` check** in the PR's checks: pending while queued or
  building, then success (its Details link opens the preview) or failure (its
  Details link opens the log in the comment).
- **A deployment** in the PR timeline, with a **View deployment** button once
  it is live.

Commits on `main` get a `CSII staging` check and a Staging deployment the same
way. A staging build that fails comments once on the PR whose merge it built.

### Which PRs get a preview

Every open PR from a `passionseed/web` branch, drafts and any base branch
included, except:

- forks (their code is not ours to run on CSII);
- PRs labeled `no-preview`;
- bot PRs (dependency bumps) and PRs with no activity for 7 days, unless
  labeled `csii-preview`. Any push or comment on an idle PR brings its preview back.

To rebuild a PR's commit now, for example after a flaky failure, add the
`csii-redeploy` label. CSII removes it within about a minute and starts the
build, even when that commit is already live.

### After a PR closes

A preview's link keeps working for 30 days after its PR closes, so a link
shared in chat still opens something useful:

| The PR was | `https://pr-<number>.passionseed.org/<path>?<query>` |
| --- | --- |
| Merged, and staging serves that merge | 302 to `https://staging.passionseed.org/<path>?<query>`, the same page on staging |
| Merged, staging still building it | "Merged, staging is updating", which reloads every 20 seconds until the redirect takes over |
| Merged over an hour ago, staging still without it (rolled back or failing) | "Merged, not on staging yet", with links to the PR and staging, no reloading |
| Merged into another branch, such as a `proj/` branch | "This preview was merged", with a link to the PR |
| Closed without merging | "This preview was closed", with a link to the PR |
| Reopened | its preview again, once it is rebuilt |

Cloudflare Access still asks for the login on both the old link and staging.
These answers are sent with `Cache-Control: no-store`, so neither Cloudflare nor
the browser keeps one after it changes. After 30 days the link answers 404, like
any address the gateway does not know.

`sync.py` lists the PRs closed in the last 30 days in `closed-previews.json`:
in the same pass that takes a closed PR's preview down, and every 10 minutes so
old ones drop out. It needs `github.token`: without it the closed list is
skipped (logged once), so anonymous reads stay within GitHub's 60 an hour for
the PR list previews depend on. If the list cannot be read, the last file stays
and the next PR list refresh tries again. A broken or unreadable file only
drops the closed-PR routes, never the routes to staging and live previews. `cloudflare-gateway.py` turns each one into a route,
checking whether the merge commit is in staging's history in `source.git`. It
runs again whenever staging deploys, so the redirect starts as soon as staging
serves the merge. PRs closed before this was installed are included too.

## Operate CSII

The files in `ops/csii-web/` run from `~/passionseed/web-deploy/` on CSII, and
the systemd unit from `~/.config/systemd/user/`. A PR cannot change what runs:
the operator copies reviewed files from `main` (see [Install or update](#install-or-update)).

`passionseed-web-sync.service` runs `sync.py --watch` and stays up:

```bash
systemctl --user status passionseed-web-sync.service
journalctl --user -u passionseed-web-sync.service -f
```

Every build logs its lines tagged with the slot (`staging | ...`,
`pr-500 | ...`) and ends with `Ready: <url> (<sha>) built in RAM: source Ns,
build Ns, copy Ns, start Ns, total Ns` and `<slot>: <sha> live Ns after it was
first seen`. A restart lets builds in progress finish first, so it can take a
few minutes.

### How a build runs

CSII's disk is a spinning disk shared by everyone on the machine, so builds
stay off it:

1. **In RAM.** Each slot (`staging`, `pr-<number>`) has a work directory in
   `/dev/shm/passionseed-csii-<uid>/<slot>/` (mode 700) with the commit's
   tracked tree (without `output/`, marketing renders the app never reads),
   `node_modules`, a pnpm store and the Turbopack cache. It outlives the build,
   so the next build of that slot only reinstalls what the lockfile changed
   and only recompiles what the commit changed. A new preview starts from a
   copy of staging's Turbopack cache, so its first build is warm too. Slots
   share no files, so a PR build cannot change what staging runs.
2. **Within a budget.** All work directories together stay under 40 GiB while
   builds run, and idle ones are trimmed back to 20 GiB (longest unused preview
   first, never staging's) when a build ends. A build starts in RAM only if
   `/dev/shm` and the machine's available memory both keep 16 GiB free for
   others. Otherwise the least recently used work
   directories go first (a preview never pushes out staging), and if it still
   does not fit the build runs in `~/passionseed/web-deploy/work/` on disk:
   slower, same result. A `.next/cache` past 3 GiB starts again empty.
3. **In a throwaway container** (`passionseed-csii-build-<slot>`, 16 CPUs,
   20 GB memory, no capabilities) that sees only that slot's work directory.
   A cold build peaks at about 12.5 GiB of memory, a warm one at about 11
   (cgroup peak, page cache included).
   It runs `pnpm install --frozen-lockfile` and `pnpm build` with
   `CSII_STANDALONE=1`, which makes `next.config.mjs` emit a standalone server.
   A build that fails with a warm cache runs once more from an empty one.
4. **Served from disk.** Only the standalone server (`server.js` and the
   files it traces), `public/` and `.next/static` go to
   `~/passionseed/web-deploy/runtime/<slot>-<sha>-<time>/`: about 480 MB in
   20,000 files, against 1.5 GB in 100,000 files for an image with all of
   `node_modules`. Files unchanged since the slot's current deployment are hard
   links to it, so a warm deploy writes only what changed. The slot's container
   (`passionseed-csii-<slot>-<sha>`) runs `node server.js` from there, mounted
   read-only (Next's data cache goes to a small tmpfs). A runtime with a
   symlink that leads outside it is refused. A branch that is behind `main`
   and has no standalone output still deploys: its whole app is copied
   instead, which is slower.
5. **Switched when healthy.** The new container must answer `/robots.txt` (within 3 minutes)
   before the HTTPS route and slot JSON (`staging.json`, `pr-<number>.json`)
   move to it. Then the old container stops; its runtime stays on disk as the
   slot's previous deployment, and the one before it is deleted.

### Builds side by side

Staging has its own worker, and up to three previews build beside it, so a
burst of pushes no longer waits in one line. Two warm builds side by side take
as long as one alone (78 s each, measured on 14 December), so both PRs are live
in about 80 seconds instead of 150.

Memory decides how many run. With nothing else building, any build starts.
Otherwise a build starts only if the machine's available memory, after the
16 GiB kept free for others, has 10 GiB for it on top of what the running
builds may still take (each build container's memory is read from its cgroup,
so one that has just started counts in full). Two warm builds lower available
memory by about 19 GiB together, so on a normal day that is two builds at once,
more when CSII is quiet. A PR that waits shows "queued" and starts when a build
ends; the log says `waiting for memory` once. Staging waits too, but it is
asked first on every poll, so it goes ahead of queued previews. The limits are
`PREVIEW_BUILDS`, `BUILD_RESERVE` and `RAM_BUDGET` at the top of `sync.py`.

Both images and containers come from `Dockerfile`, a Node image with pnpm
that `sync.py` builds once as `passionseed-csii-node:<hash of the file>`.

A reboot empties `/dev/shm`. The containers come back from their runtimes on
disk, and the next build of each slot is cold (about a minute slower). If a
slot's container is not running, the next poll rebuilds that slot.

### Roll a slot back

To put a slot's previous deployment back (for example, staging after a bad
merge), stop the service, roll back, and start it again:

```bash
cd ~/passionseed/web-deploy
systemctl --user stop passionseed-web-sync.service
python3 sync.py --rollback staging        # or pr-<number>
systemctl --user start passionseed-web-sync.service
```

The commit it rolled back from is held: the service does not rebuild it, and
the next commit on `main` (or the PR) replaces the rollback as usual.

### One pass by hand

Stop the service and run `python3 sync.py` (or `python3 sync.py
--staging-only`) in `~/passionseed/web-deploy/`. It refuses to run while the
service holds `deploy.lock`.

### Free the RAM

The work directories are only caches. To give the RAM back at once (the next
build of each slot is then cold):

```bash
systemctl --user stop passionseed-web-sync.service
rm -rf /dev/shm/passionseed-csii-$(id -u)
systemctl --user start passionseed-web-sync.service
```

### Install or update

Run on CSII. Copy only from `main`, and only when no build is running:

```bash
cd ~/passionseed/web-deploy
git --git-dir source.git fetch --quiet origin main:refs/csii/install
for file in Dockerfile sync.py cloudflare-gateway.py; do
  git --git-dir source.git show refs/csii/install:ops/csii-web/$file > $file.new
done
git --git-dir source.git show refs/csii/install:ops/csii-web/passionseed-web-sync.service \
  > ~/.config/systemd/user/passionseed-web-sync.service.new
systemctl --user stop passionseed-web-sync.service   # waits for running builds
for file in Dockerfile sync.py cloudflare-gateway.py; do mv $file.new $file; done
mv ~/.config/systemd/user/passionseed-web-sync.service.new \
  ~/.config/systemd/user/passionseed-web-sync.service
systemctl --user daemon-reload
systemctl --user enable --now passionseed-web-sync.service
```

To check an install, watch the journal for `Could not read the closed PRs`
(there should be none), then look at what the gateway wrote:

```bash
python3 -c 'import json; print(len(json.load(open("closed-previews.json"))), "closed PRs")'
grep -c 'return 302' cloudflare-gateway/routes.conf    # merged PRs that redirect
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' \
  -H 'Host: pr-<a merged number>.passionseed.org' 'http://127.0.0.1:18447/shift-high?x=1'
```

The last line should print `302 https://staging.passionseed.org/shift-high?x=1`.
The Python tests for these scripts run in CI and locally with
`python3 -m unittest discover -s ops/csii-web`.

## Cloudflare preview links

Reviewers open `https://staging.passionseed.org` and
`https://pr-<number>.passionseed.org` from any browser and sign in with an
emailed one-time code. Cloudflare Access allows every `@passionseed.org` address
plus the pilot reviewer Gmail address. Tailscale is not needed.

The private gateway on CSII listens on loopback port `18447` and routes by
hostname to the staging container and to each deployed `pr-<number>` container.
`sync.py` runs `cloudflare-gateway.py` after every deploy and after cleanup. The
script rewrites the Nginx routes and keeps one proxied CNAME per deployed PR
slot, pointing to the named `passionseed-csii-previews` tunnel. It removes the
record when the PR closes, goes idle, or is labeled `no-preview`. It never
touches records that do not match `pr-<number>.passionseed.org` and the tunnel
target. The `passionseed-web-cloudflare-gateway.path` user unit refreshes the
staging route when `staging.json` changes.

One-time Cloudflare setup, already done for `passionseed.org`:

- Access application `CSII previews: PR` with the destination
  `pr-*.passionseed.org`, and the existing staging application. Both allow the
  company domain and the pilot Gmail address.
- Tunnel ingress rules for `staging.passionseed.org` and `*.passionseed.org`
  (Cloudflare allows a wildcard only in that form), both to
  `http://127.0.0.1:18447`, each requiring the AUD tag of its Access application
  at the connector. The final rule returns 404. Only hostnames with a DNS record
  pointing at the tunnel reach it, and the gateway returns 404 for any host it
  does not route.
- On CSII, in `~/passionseed/web-deploy/`: `cloudflare-dns.token` (mode 600, a
  Cloudflare token limited to DNS edit on the `passionseed.org` zone) and
  `cloudflare-dns.json` with `zone_id` and `target` (`<tunnel-id>.cfargotunnel.com`).
  Without these two files the script routes PRs but skips DNS.
- A proxied wildcard record `*.passionseed.org`, CNAME to the same
  `<tunnel-id>.cfargotunnel.com`, so a closed PR's hostname still reaches the
  gateway after its own record is removed (see [After a PR closes](#after-a-pr-closes)).
  Without it, closed PRs' links fail as before: the browser cannot find the site.
  Keeping one record per closed PR instead would mean about 400 records a month.
  Records that exist (`www`, `staging`, mail) win over the wildcard, so they are
  unaffected. Any other unknown subdomain now reaches the tunnel, where the
  connector refuses it: Cloudflare Access only lets through `staging` and
  `pr-*`, and the gateway answers 404 for any host it does not route.

`sync.py` posts the link only after the route and DNS record exist, because a
browser that opened it earlier can cache "site not found" for up to 30 minutes.
The comment, checks and deployments need `github.token` in
`~/passionseed/web-deploy/` (mode 600): a fine-grained token for
`passionseed/web` with **Pull requests**, **Deployments** and **Commit
statuses**, each read and write. With only Pull requests, the comment still
works and the checks and deployments are skipped (the journal logs each
refusal). Without the token, previews work, nothing is posted, and the
`csii-redeploy` label does nothing. Which GitHub deployment belongs to which
slot and commit is kept in `github-deployments.json`, so a restart keeps
updating the same ones.

The `Preview health` workflow opens staging through Cloudflare Access every 15
minutes and fails after four tries over about three minutes. It uses an Access
service token, with its ID and secret in the repository secrets
`CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. The token has a policy on
the staging and PR applications, so agent QA can use it too.

The connector uses its own read-only credential file on CSII. For login and
data on previews, see [Login and data](#login-and-data).

## Release

Review the staged commit and check GitHub CI. From a trusted local checkout on
a machine with GitHub CLI access, CSII SSH access, and Vercel CLI access to the
linked production project:

```bash
ops/csii-web/vercel-release.sh --check <full-tested-sha>
ops/csii-web/vercel-release.sh <full-tested-sha>
```

The command requires the SHA to be on `main`, have successful CI, and match the
commit currently on CSII staging. It deploys a clean archive with Vercel
production settings, publishes the build's code, fonts and pictures to Cloudflare
([how it works](../../ops/static-cdn/README.md)), checks them, and then makes it
live. This needs `wrangler login` with access to the passionseed.org zone. Add
`--without-cloudflare` to serve every file from Vercel instead. Verify the live
URL after the deploy. If it fails after
promotion, use the Vercel production rollback for the previous deployment.

At initial cutover, disconnect the project's Git integration after confirming
the live production project and the CSII workflow. This also stops builds from
older branches whose commits lack `git.deploymentEnabled: false`. Keep the
GitHub CI `build` check required.
