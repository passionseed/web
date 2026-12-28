#!/usr/bin/env bash
# Downloads the browser files a Vercel build packed for Cloudflare (lib/media/static-bundle.mjs).
set -euo pipefail
url=$1 name=$2 out=$3 linked=$4  # linked: a folder linked to the Vercel project
# The build's own address needs a team login, so go through the Vercel CLI.
vercel curl "/static-bundle/$name.tgz" --deployment "$url" --cwd "$linked" -- --silent --show-error --fail --output "$out.part"
tar -tzf "$out.part" >/dev/null
mv "$out.part" "$out"
