# Web deployment

| Trigger | Environment |
| --- | --- |
| Ready PR from a PassionSeed branch with the `csii-preview` label | Private CSII preview for its latest commit |
| Merge to `main` | [Private CSII staging](https://staging.passionseed.org) |
| Maintainer runs the release command with the staged SHA | Production on Vercel |

CSII checks GitHub every 15 seconds and starts a build as soon as `main` or a
labeled PR has a new commit. Staging builds on its own worker and never waits
for a preview; up to two previews build beside it. A slot that already serves
a commit is not rebuilt, and a build that fails is retried after 15 minutes or
on the next commit, whichever comes first. A preview lives at `https://pr-<number>.passionseed.org`, for example
`https://pr-500.passionseed.org`. The same preview also answers on the team
tailnet at `https://shift-high-preview.lion-yo.ts.net:<20000 + number>`. A
closed, unlabeled, fork, or draft PR has no preview. Failed builds leave the last healthy deployment
available. The deployments use placeholder backend settings for public-page
review. Login, real data, and scheduled jobs require a separate test backend.

## Operate CSII

From a reviewed checkout, copy `Dockerfile`, `sync.py` and `cloudflare-gateway.py` from `ops/csii-web/`
into `~/passionseed/web-deploy/` on CSII. Copy the systemd units in that
directory to `~/.config/systemd/user/`. Run these commands on CSII:

```bash
systemctl --user daemon-reload
systemctl --user enable passionseed-web-sync.service
systemctl --user restart passionseed-web-sync.service
journalctl --user -u passionseed-web-sync.service -f
```

`passionseed-web-sync.service` runs `sync.py --watch` and stays up. A restart
lets builds in progress finish first, so it can take a few minutes. Every build
logs its lines tagged with the slot (`staging | ...`, `pr-500 | ...`) and ends
with `Ready: <url> (<sha>) build Ns, total Ns` and `<slot>: <sha> live Ns after
it was first seen`. To make one pass by hand, stop the service and run
`python3 sync.py` (or `python3 sync.py --staging-only`) in
`~/passionseed/web-deploy/`; it refuses to run while the service holds
`deploy.lock`.

The sync process gets source from GitHub and uses the existing Tailscale Serve
node for private HTTPS. It publishes each app container on loopback and moves
its HTTPS route only after an HTTP health check. The old container keeps
serving until the routes point at the new one. Slot JSON files under
`~/passionseed/web-deploy/` identify the live commit and URL.

The build context is the commit's tracked tree without `output/` (marketing
renders the app never reads). If app code ever reads a file under `output/`,
remove that exclusion in `sync.py`.

Docker on CSII lives on a spinning disk, which is the slowest part of a build,
so the Dockerfile avoids copying `node_modules` between stages. Two BuildKit
cache mounts outlive builds: `passionseed-csii-pnpm-store` (the pnpm store) and
`passionseed-csii-turbopack` (Turbopack's build cache; each concurrent build
gets its own copy). Deleting them only makes the next build slower:

```bash
docker buildx du --verbose | grep -B3 -A8 'passionseed-csii-'   # sizes and IDs
docker buildx prune --force --filter id=<ID>                     # one entry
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
