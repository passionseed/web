# Web deployment

| Trigger | Environment |
| --- | --- |
| Ready PR from a PassionSeed branch with the `csii-preview` label | Private CSII preview for its latest commit |
| Merge to `main` | [Private CSII staging](https://shift-high-preview.lion-yo.ts.net:8447) |
| Maintainer runs the release command with the staged SHA | Production on Vercel |

CSII checks for new work every five minutes after the previous sync finishes.
The preview URL has the same hostname as staging and uses port `20000 + PR number`.
For example, PR 500 would use `https://shift-high-preview.lion-yo.ts.net:20500`.
Connect to the team tailnet to use these links. A closed, unlabeled, fork, or
draft PR has no preview. Failed builds leave the last healthy deployment
available. The deployments use placeholder backend settings for public-page
review. Login, real data, and scheduled jobs require a separate test backend.

## Operate CSII

From a reviewed checkout, copy `Dockerfile` and `sync.py` from `ops/csii-web/`
into `~/passionseed/web-deploy/` on CSII. Copy the systemd units in that
directory to `~/.config/systemd/user/`. Run these commands on CSII:

```bash
systemctl --user daemon-reload
systemctl --user enable --now passionseed-web-sync.timer
systemctl --user start passionseed-web-sync.service
journalctl --user -u passionseed-web-sync.service -n 50 --no-pager
```

The sync process gets source from GitHub and uses the existing Tailscale Serve
node for private HTTPS. It publishes each app container on loopback and moves
its HTTPS route only after an HTTP health check. Slot JSON files under
`~/passionseed/web-deploy/` identify the live commit and URL.

## Cloudflare preview pilot

The private gateway on CSII serves only the staging and PR 462 hostnames on
loopback port `18447`. The `passionseed-web-cloudflare-gateway.path` user unit
updates Nginx when the corresponding deployment record changes. The tunnel
connector uses its own read-only credential file on CSII.

Publish `staging.passionseed.org` and `pr-462.passionseed.org` only after each
has a self-hosted Cloudflare Access application with a reviewer allowlist.
Point both ingress rules to `http://127.0.0.1:18447` and require the
corresponding Access JWT at the connector. The final ingress rule returns 404.
Use proxied CNAME records pointing to the named `passionseed-csii-previews`
tunnel. Verify that an unauthenticated request redirects to Access before
sharing a link.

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
