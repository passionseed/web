#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
check_only=false
cloudflare=true
while [[ ${1:-} == --* ]]; do
  case "$1" in
    --check) check_only=true ;;
    # The way back if Cloudflare has a problem: Vercel serves every file itself.
    --without-cloudflare) cloudflare=false ;;
    *) break ;;
  esac
  shift
done
if [[ $# != 1 || ! "$1" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Usage: $0 [--check] [--without-cloudflare] <full commit SHA reviewed on CSII staging>" >&2
  exit 2
fi
sha=$1

project_file="$(git rev-parse --path-format=absolute --git-common-dir)/../.vercel/project.json"
if [[ ! -f "$project_file" ]]; then
  echo "Link the main checkout to the PassionSeed Vercel project first." >&2
  exit 1
fi

git fetch origin refs/heads/main
if ! git merge-base --is-ancestor "$sha" FETCH_HEAD; then
  echo "The release commit must be on origin/main." >&2
  exit 1
fi

ci_run=$(gh run list --repo passionseed/web --workflow ci.yml --event push \
  --branch main --commit "$sha" --limit 1 --json conclusion --jq '.[0].conclusion')
if [[ "$ci_run" != success ]]; then
  echo "The release commit needs a successful CI run on main." >&2
  exit 1
fi

staged_sha=$(ssh -o BatchMode=yes csii 'cat ~/passionseed/web-deploy/staging.json' | jq -er '.sha')
if [[ "$sha" != "$staged_sha" ]]; then
  echo "CSII staging currently serves $staged_sha. Verify it before releasing." >&2
  exit 1
fi

if [[ "$check_only" == true ]]; then
  echo "Staging and CI match $sha."
  exit 0
fi

release_dir=$(mktemp -d)
trap 'rm -rf "$release_dir"' EXIT
git archive "$sha" | tar -xf - -C "$release_dir"
mkdir "$release_dir/.vercel"
cp "$project_file" "$release_dir/.vercel/project.json"

if [[ "$cloudflare" == false ]]; then
  vercel deploy --cwd "$release_dir" --prod --yes
  exit 0
fi

# Code, fonts and pictures come from Cloudflare (ops/static-cdn/README.md). Build without going
# live, publish that build's files, check that they all open, and only then switch the site over.
bundle=$(openssl rand -hex 16)
url=$(vercel deploy --cwd "$release_dir" --prod --skip-domain --yes \
  --build-env STATIC_HOST=https://static.passionseed.org --build-env STATIC_BUNDLE="$bundle")
echo "Built $url (not live yet)."

kept="${PASSIONSEED_BUNDLES:-$HOME/.cache/passionseed-static}"
mkdir -p "$kept"
"$release_dir/ops/static-cdn/fetch-bundle.sh" "$url" "$bundle" "$kept/$(date -u +%Y%m%dT%H%M%SZ)-${sha:0:9}.tgz" "$release_dir"

# This release and the one before it, so a page that is open during the switch keeps working.
bundles=()
while IFS= read -r file; do bundles+=("$file"); done < <(ls -1 "$kept"/*.tgz | sort -r | head -2)
"$release_dir/ops/static-cdn/publish.sh" production "$release_dir/public" "${bundles[@]}"

vercel promote "$url" --cwd "$release_dir" --yes --timeout 5m
echo "Live: $url"
