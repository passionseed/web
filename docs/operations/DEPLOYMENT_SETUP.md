# Web deployment

| Trigger | Environment |
| --- | --- |
| Ready PR from a PassionSeed branch with the `csii-preview` label | Private CSII preview for its latest commit |
| Merge to `main` | [Private CSII staging](https://staging.passionseed.org) |
| Maintainer runs the release command with the staged SHA | Production on Vercel |

CSII checks GitHub every 15 seconds and starts a build as soon as `main` or a
labeled PR has a new commit. Staging builds on its own worker and never waits
for a preview; one preview builds beside it. A merge is usually live on staging
about two minutes later. A slot that already serves a commit is not rebuilt, and
a build that fails is retried after 15 minutes or on the next commit, whichever
comes first. A preview lives at `https://pr-<number>.passionseed.org`, for example
`https://pr-500.passionseed.org`. The same preview also answers on the team
tailnet at `https://shift-high-preview.lion-yo.ts.net:<20000 + number>`. A
closed, unlabeled, fork, or draft PR has no preview. Failed builds leave the last healthy deployment
available. The deployments use placeholder backend settings for public-page
review. Login, real data, and scheduled jobs require a separate test backend.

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
2. **Within a budget.** All work directories together stay under 20 GiB, and a
   build starts in RAM only if `/dev/shm` and the machine's available memory
   both keep 16 GiB free for others. Otherwise the least recently used work
   directories go first (a preview never pushes out staging), and if it still
   does not fit the build runs in `~/passionseed/web-deploy/work/` on disk:
   slower, same result. A `.next/cache` past 3 GiB starts again empty.
3. **In a throwaway container** (`passionseed-csii-build-<slot>`, 16 CPUs,
   20 GB memory, no capabilities) that sees only that slot's work directory.
   A cold build peaks at about 12.5 GiB of memory, a warm one at about 6.5.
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
record when the PR closes, loses its label, or goes back to draft. It never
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

When a preview is live, `sync.py` keeps one comment on the PR with its link
and the latest commit. It comments only after the route and DNS record exist,
because a browser that opened the link earlier can cache "site not found" for up
to 30 minutes. This needs `github.token` in `~/passionseed/web-deploy/` (mode 600,
a fine-grained token for `passionseed/web` with Pull requests read and write).
Without it, previews work and no comment is posted.

The `Preview health` workflow opens staging through Cloudflare Access every 15
minutes and fails after four tries over about three minutes. It uses an Access
service token, with its ID and secret in the repository secrets
`CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`. The token has a policy on
the staging and PR applications, so agent QA can use it too.

The connector uses its own read-only credential file on CSII. Previews use
placeholder backend settings, so login and real data do not work in them.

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
production settings. Verify the live URL after the deploy. If it fails after
promotion, use the Vercel production rollback for the previous deployment.

At initial cutover, disconnect the project's Git integration after confirming
the live production project and the CSII workflow. This also stops builds from
older branches whose commits lack `git.deploymentEnabled: false`. Keep the
GitHub CI `build` check required.
