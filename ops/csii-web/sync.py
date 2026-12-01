#!/usr/bin/env python3
"""Build trusted PassionSeed web commits and serve them privately on CSII."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen

REPO = "passionseed/web"
STATE = Path.home() / "passionseed" / "web-deploy"
SOURCE = STATE / "source.git"
TAILSCALE_HOST = "shift-high-preview.lion-yo.ts.net"
TAILSCALE = (
    "docker", "exec", "company-brain-tailscale-preview",
    "tailscale", "--socket=/tmp/preview-tailscaled.sock",
)
STAGING_PORT = 8447
PREVIEW_LABEL = "csii-preview"
GITHUB_TOKEN = STATE / "github.token"
COMMENT_MARKER = "<!-- csii-preview -->"


def run(*args, capture=False, **kwargs):
    result = subprocess.run(args, check=True, text=True, capture_output=capture, **kwargs)
    return result.stdout.strip() if capture else None


def git(*args, **kwargs):
    return run("git", "--git-dir", str(SOURCE), *args, **kwargs)


def preview_pull_requests():
    # Fetch the full list before using it for cleanup.
    previews = {}
    url = f"https://api.github.com/repos/{REPO}/pulls?state=open&per_page=100"
    while url:
        request = Request(url, headers={"Accept": "application/vnd.github+json"})
        with urlopen(request, timeout=15) as response:
            pulls = json.load(response)
            next_page = re.search(r'<([^>]+)>; rel="next"', response.headers.get("Link", ""))
        for pull in pulls:
            head = pull["head"]
            number = pull["number"]
            if (
                not pull["draft"]
                and pull["base"]["ref"] == "main"
                and (head["repo"] or {}).get("full_name") == REPO
                and any(label["name"] == PREVIEW_LABEL for label in pull["labels"])
            ):
                previews[f"pr-{number}"] = head["sha"]
        url = next_page[1] if next_page else None
    return previews


def port_for(slot):
    if slot == "staging":
        return STAGING_PORT
    port = 20000 + int(slot.removeprefix("pr-"))
    if port > 65535:
        raise ValueError(f"No preview port for {slot}")
    return port


def docker_remove(kind, name):
    # Cleanup is best effort. A failed cleanup must not roll back a healthy deployment.
    subprocess.run(
        ["docker", kind, "rm", "-f", name], stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, check=False,
    )


def deploy(slot, sha):
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Expected a full commit SHA")

    state_file = STATE / f"{slot}.json"
    previous = json.loads(state_file.read_text()) if state_file.exists() else None
    if previous and previous["sha"] == sha:
        return False

    print(f"Building {slot} at {sha}", flush=True)
    port = port_for(slot)
    site_url = f"https://{TAILSCALE_HOST}:{port}"
    image = f"passionseed-csii:{slot}-{sha[:12]}"
    name = f"passionseed-csii-{slot}-{sha[:12]}"

    # Only the tracked tree enters the build. Dockerfile and deployment scripts
    # are installed by the operator, outside the tree a PR can change.
    with tempfile.TemporaryDirectory(dir=STATE) as context:
        with tempfile.TemporaryFile() as archive:
            subprocess.run(
                ["git", "--git-dir", str(SOURCE), "archive", sha],
                stdout=archive, check=True,
            )
            archive.seek(0)
            subprocess.run(["tar", "-xf", "-", "-C", context], stdin=archive, check=True)
        run(
            "docker", "build", "--file", str(STATE / "Dockerfile"), "--tag", image,
            "--build-arg", f"SITE_URL={site_url}", context, timeout=1800,
        )

    docker_remove("container", name)
    try:
        run(
            "docker", "run", "--detach", "--name", name, "--restart", "unless-stopped",
            "--cpus", "2", "--memory", "2g", "--pids-limit", "256",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--publish", "127.0.0.1::3000", "--env", f"NEXT_PUBLIC_SITE_URL={site_url}",
            "--env", "NEXT_PUBLIC_SUPABASE_URL=https://placeholder.invalid",
            "--env", "NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key", image,
        )
        bound = run("docker", "port", name, "3000/tcp", capture=True)
        local_url = f"http://{bound}"
        for _ in range(30):
            try:
                with urlopen(f"{local_url}/robots.txt", timeout=3) as response:
                    if response.status == 200:
                        break
            except OSError:
                pass
            time.sleep(2)
        else:
            run("docker", "logs", "--tail", "40", name)
            raise RuntimeError(f"{slot} did not pass the HTTP health check")

        run(*TAILSCALE, "serve", "--bg", f"--https={port}", local_url)
    except Exception:
        docker_remove("container", name)
        raise

    pending = state_file.with_suffix(".tmp")
    pending.write_text(json.dumps({
        "sha": sha, "url": site_url, "name": name, "image": image,
    }) + "\n")
    pending.replace(state_file)
    if previous:
        docker_remove("container", previous["name"])
        docker_remove("image", previous["image"])
    print(f"Ready: {site_url} ({sha})", flush=True)
    return True


def publish_routes():
    # Routing and DNS problems are logged by the gateway script and must not
    # stop the next build. True means the routes and DNS records are in place.
    result = subprocess.run([sys.executable, "cloudflare-gateway.py"], cwd=STATE, check=False)
    return result.returncode == 0


def github(method, path, payload=None):
    token = GITHUB_TOKEN.read_text().strip()
    request = Request(
        f"https://api.github.com{path}", method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={
            "Accept": "application/vnd.github+json", "Authorization": f"Bearer {token}",
            "Content-Type": "application/json", "User-Agent": "passionseed-csii-sync",
        },
    )
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def comment_preview(number, sha):
    """Keep one comment on the PR with the preview link for its latest commit.

    Only call this once the link works. Anyone who opens it earlier can get a
    cached "site not found" for up to 30 minutes.
    """
    if not GITHUB_TOKEN.exists() or not (STATE / "cloudflare-dns.json").exists():
        return
    body = (
        f"{COMMENT_MARKER}\n"
        f"**Preview is ready** for `{sha[:8]}`: https://pr-{number}.passionseed.org/\n\n"
        "Sign in with a `@passionseed.org` email and the code Cloudflare sends you. "
        "If the browser says the site can't be found, wait a few minutes and reload."
    )
    login = github("GET", "/user")["login"]
    comments = github("GET", f"/repos/{REPO}/issues/{number}/comments?per_page=100")
    mine = next(
        (c for c in comments if c["user"]["login"] == login and c["body"].startswith(COMMENT_MARKER)),
        None,
    )
    if mine is None:
        github("POST", f"/repos/{REPO}/issues/{number}/comments", {"body": body})
    elif mine["body"] != body:
        github("PATCH", f"/repos/{REPO}/issues/comments/{mine['id']}", {"body": body})


def sync():
    if not SOURCE.exists():
        git("init", "--bare", "-q")
        git("remote", "add", "origin", f"https://github.com/{REPO}.git")
    git("fetch", "--quiet", "--no-tags", "origin", "refs/heads/main")
    deploy("staging", git("rev-parse", "FETCH_HEAD", capture=True))

    if "--staging-only" in sys.argv:
        return

    previews = preview_pull_requests()
    for file in STATE.glob("pr-*.json"):
        slot = file.stem
        if slot not in previews:
            previous = json.loads(file.read_text())
            run(*TAILSCALE, "serve", f"--https={port_for(slot)}", "off")
            docker_remove("container", previous["name"])
            docker_remove("image", previous["image"])
            file.unlink()
    routes_ready = publish_routes()

    for slot, sha in previews.items():
        try:
            number = slot.removeprefix("pr-")
            git("fetch", "--quiet", "--no-tags", "origin", f"refs/pull/{number}/head")
            if git("rev-parse", "FETCH_HEAD", capture=True) == sha:
                if deploy(slot, sha):
                    routes_ready = publish_routes()
                if routes_ready:
                    comment_preview(number, sha)
        except (subprocess.SubprocessError, RuntimeError, OSError, KeyError) as error:
            print(f"{slot}: {error}", file=sys.stderr, flush=True)


if __name__ == "__main__":
    os.umask(0o077)
    sync()
