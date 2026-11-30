#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
check_only=false
if [[ ${1:-} == --check ]]; then
  check_only=true
  shift
fi
if [[ $# != 1 || ! "$1" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Usage: $0 [--check] <full commit SHA reviewed on CSII staging>" >&2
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
vercel deploy --cwd "$release_dir" --prod --yes
