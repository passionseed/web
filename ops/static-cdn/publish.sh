#!/usr/bin/env bash
# Publishes one release's browser files to Cloudflare (see README.md).
set -euo pipefail

if [[ $# -lt 3 || ! "$1" =~ ^(production|preview)$ ]]; then
  echo "Usage: $0 <production|preview> <public folder> <bundle.tgz> [older bundle.tgz ...]" >&2
  exit 2
fi
target=$1 public=$2 newest=$3
shift 2
here="$(cd "$(dirname "$0")" && pwd)"
site="$(mktemp -d)"
trap 'rm -rf "$site"' EXIT

# Pictures from public/, at the same paths. Nothing else in there is a browser picture.
(cd "$public" && find . -type f \( -iname '*.avif' -o -iname '*.gif' -o -iname '*.ico' -o -iname '*.jpg' \
  -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.svg' -o -iname '*.webp' \) -print0 | tar -cf - --null -T -) | tar -xf - -C "$site"

# Oldest first, so the newest release wins where two share a path.
mkdir -p "$site/_next"
bundles=("$@")
for ((i = ${#bundles[@]} - 1; i >= 0; i--)); do
  tar -xzf "${bundles[i]}" -C "$site/_next"
done
find "$site/_next" -name '*.map' -delete
cp "$here/_headers" "$site/_headers"

count=$(find "$site" -type f | wc -l | tr -d ' ')
if ((count > 20000)); then
  echo "$count files is over Cloudflare's free limit of 20,000. Pass fewer older bundles." >&2
  exit 1
fi
echo "Publishing $count files ($target)."

flags=()
[[ "$target" == preview ]] && flags=(--env preview) || flags=(--env "")
wrangler deploy --config "$here/wrangler.jsonc" --assets "$site" "${flags[@]}"

# Every file of the new release must open before the site points at it.
host=https://static.passionseed.org
[[ "$target" == preview ]] && host=https://passionseed-static-preview.seedpassion.workers.dev
"$here/check.sh" "$host" "$newest"
