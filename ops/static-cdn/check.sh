#!/usr/bin/env bash
# Opens every file of a bundle on Cloudflare; fails if any is missing or can't be used by the site.
set -euo pipefail
host=$1 bundle=$2
list="$(mktemp)"
trap 'rm -f "$list"' EXIT
tar -tzf "$bundle" | grep -v -e '/$' -e '\.map$' | sed "s#^\./##; s#^#$host/_next/#" >"$list"
total=$(wc -l <"$list" | tr -d ' ')
for attempt in 1 2 3 4 5 6; do
  # A new address can take a minute to answer everywhere.
  good=$(xargs -P 24 -n 20 curl -sI --max-time 20 -H 'Origin: https://www.passionseed.org' <"$list" |
    tr -d '\r' | awk 'BEGIN{RS="";IGNORECASE=1} /^HTTP\/[0-9.]+ 200/ && tolower($0) ~ /access-control-allow-origin: \*/ && tolower($0) ~ /immutable/ {n++} END{print n+0}')
  if [[ "$good" == "$total" ]]; then
    echo "All $total files open on $host."
    exit 0
  fi
  echo "$good of $total files open so far (try $attempt)."
  sleep 10
done
echo "Some files don't open on $host. Don't release." >&2
exit 1
