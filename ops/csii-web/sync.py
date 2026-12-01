#!/usr/bin/env python3
"""Build trusted PassionSeed web commits and serve them privately on CSII.

The service runs `sync.py --watch`. Every few seconds it asks GitHub for the
current commits with one `git ls-remote`, and starts a build as soon as staging
or an opted-in PR preview needs one: staging on its own worker, previews on two
more, so at most three builds run at once and staging never waits for a preview.
The GitHub API (which PRs carry the label) is read only when a PR ref moved or
once a minute. A slot that already serves the wanted commit is never rebuilt.

`sync.py` without `--watch` makes one pass, waits for its builds, and exits.
`--staging-only` skips previews.
"""

from concurrent.futures import ThreadPoolExecutor
import fcntl
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import threading
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

REPO = "passionseed/web"
REMOTE = f"https://github.com/{REPO}.git"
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
NAME = "passionseed-csii"  # image repository and container name prefix
# Marketing renders (more than half the tree's bytes) that the app never
# reads. CSII's disk is the slowest part of a build, so they stay out of it.
ARCHIVE_EXCLUDE = (":(exclude)output",)

POLL_SECONDS = 15
# Labels, drafts and closed PRs do not move a ref, so the PR list is also
# re-read on a timer. Without a token GitHub allows 60 requests an hour.
PULLS_REFRESH_SECONDS = 60
PULLS_REFRESH_SECONDS_NO_TOKEN = 300
PREVIEW_BUILDS = 2
RETRY_FAILED_SECONDS = 15 * 60
RETRY_COMMENT_SECONDS = 5 * 60
BUILD_TIMEOUT_SECONDS = 1800

output_lock = threading.Lock()
git_lock = threading.Lock()  # one fetch at a time in the shared bare repository
ops_lock = threading.Lock()  # Tailscale Serve, slot records, routes and cleanup
etags = {}
routes_ready = False


def log(message, error=False):
    with output_lock:
        stream = sys.stderr if error else sys.stdout
        stream.write(f"{message}\n")
        stream.flush()


def run(*args, capture=False, **kwargs):
    result = subprocess.run(args, check=True, text=True, capture_output=capture, **kwargs)
    return result.stdout.strip() if capture else None


def run_logged(prefix, *args, timeout):
    """Run a command and copy its output to the journal, each line tagged with
    the slot, so concurrent builds stay readable."""
    with subprocess.Popen(
        args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace",
    ) as process:
        killer = threading.Timer(timeout, process.kill)
        killer.start()
        try:
            for line in process.stdout:
                log(f"{prefix} | {line.rstrip()}")
        finally:
            killer.cancel()
        if process.wait() != 0:
            raise subprocess.CalledProcessError(process.returncode, args)


def git(*args, **kwargs):
    return run("git", "--git-dir", str(SOURCE), *args, **kwargs)


def fetch(remote_ref, local_ref):
    """Fetch one ref into the bare repository and return its commit."""
    with git_lock:
        git("fetch", "--quiet", "--no-tags", "origin", f"+{remote_ref}:{local_ref}", timeout=600)
        return git("rev-parse", local_ref, capture=True)


def remote_heads():
    """main and every PR head, from one cheap request."""
    listing = run(
        "git", "ls-remote", REMOTE, "refs/heads/main", "refs/pull/*/head",
        capture=True, timeout=60,
    )
    return {ref: sha for sha, ref in (line.split("\t") for line in listing.splitlines())}


def github(method, path, payload=None, auth=True):
    """Call the GitHub API. GETs send the last ETag, and GitHub does not count
    an unchanged (304) answer against the rate limit."""
    url = path if path.startswith("https://") else f"https://api.github.com{path}"
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "passionseed-csii-sync"}
    if auth and GITHUB_TOKEN.exists():
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN.read_text().strip()}"
    cached = etags.get((url, auth)) if method == "GET" else None
    if cached:
        headers["If-None-Match"] = cached[0]
    data = None
    if payload is not None:
        data = json.dumps(payload).encode()
        headers["Content-Type"] = "application/json"
    request = Request(url, method=method, data=data, headers=headers)
    try:
        with urlopen(request, timeout=15) as response:
            body = json.load(response)
            link = response.headers.get("Link", "")
            if method == "GET" and response.headers.get("ETag"):
                etags[(url, auth)] = (response.headers["ETag"], body, link)
            return body, link
    except HTTPError as error:
        if error.code == 304 and cached:
            return cached[1], cached[2]
        raise


def preview_pull_requests():
    # Fetch the full list before using it for cleanup.
    previews = {}
    url = f"https://api.github.com/repos/{REPO}/pulls?state=open&per_page=100"
    while url:
        try:
            pulls, link = github("GET", url)
        except HTTPError as error:
            if error.code != 401:
                raise
            # An expired token must not stop previews; fall back to anonymous reads.
            log("GitHub rejected github.token; listing PRs anonymously", error=True)
            pulls, link = github("GET", url, auth=False)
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
        next_page = re.search(r'<([^>]+)>; rel="next"', link)
        url = next_page[1] if next_page else None
    return previews


def port_for(slot):
    if slot == "staging":
        return STAGING_PORT
    port = 20000 + int(slot.removeprefix("pr-"))
    if port > 65535:
        raise ValueError(f"No preview port for {slot}")
    return port


def remote_ref(slot):
    return "refs/heads/main" if slot == "staging" else f"refs/pull/{slot.removeprefix('pr-')}/head"


def state_file(slot):
    return STATE / f"{slot}.json"


def served(slot):
    """The deployment a slot serves now, or None."""
    try:
        return json.loads(state_file(slot).read_text())
    except FileNotFoundError:
        return None


def docker_remove(kind, name):
    # Cleanup is best effort. A failed cleanup must not roll back a healthy deployment.
    subprocess.run(
        ["docker", kind, "rm", "-f", name], stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, check=False,
    )


def publish_routes():
    # Routing and DNS problems are logged by the gateway script and must not
    # stop the next build. True means the routes and DNS records are in place.
    global routes_ready
    result = subprocess.run([sys.executable, "cloudflare-gateway.py"], cwd=STATE, check=False)
    routes_ready = result.returncode == 0
    return routes_ready


def deploy(slot, sha):
    """Build, start and health-check `sha`, then move the slot to it.

    The previous container keeps serving until the new one is healthy and the
    routes point at it; only then is it removed.
    """
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Expected a full commit SHA")

    started = time.monotonic()
    log(f"Building {slot} at {sha}")
    port = port_for(slot)
    site_url = f"https://{TAILSCALE_HOST}:{port}"
    image = f"{NAME}:{slot}-{sha[:12]}"
    name = f"{NAME}-{slot}-{sha[:12]}"

    # Only the tracked tree enters the build. Dockerfile and deployment scripts
    # are installed by the operator, outside the tree a PR can change.
    with tempfile.TemporaryDirectory(dir=STATE) as context:
        with tempfile.TemporaryFile() as archive:
            subprocess.run(
                ["git", "--git-dir", str(SOURCE), "archive", sha, "--", ".", *ARCHIVE_EXCLUDE],
                stdout=archive, check=True,
            )
            archive.seek(0)
            subprocess.run(["tar", "-xf", "-", "-C", context], stdin=archive, check=True)
        run_logged(
            slot, "docker", "build", "--progress=plain", "--file", str(STATE / "Dockerfile"),
            "--tag", image, "--build-arg", f"SITE_URL={site_url}", context,
            timeout=BUILD_TIMEOUT_SECONDS,
        )
    built = time.monotonic()

    docker_remove("container", name)
    try:
        run(
            "docker", "run", "--detach", "--name", name, "--restart", "unless-stopped",
            "--cpus", "2", "--memory", "2g", "--pids-limit", "256",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--publish", "127.0.0.1::3000", "--env", f"NEXT_PUBLIC_SITE_URL={site_url}",
            "--env", "NEXT_PUBLIC_SUPABASE_URL=https://placeholder.invalid",
            "--env", "NEXT_PUBLIC_SUPABASE_ANON_KEY=placeholder-anon-key", image,
            capture=True,
        )
        bound = run("docker", "port", name, "3000/tcp", capture=True)
        local_url = f"http://{bound}"
        for _ in range(60):
            try:
                with urlopen(f"{local_url}/robots.txt", timeout=3) as response:
                    if response.status == 200:
                        break
            except OSError:
                pass
            time.sleep(1)
        else:
            logs = subprocess.run(
                ["docker", "logs", "--tail", "40", name], text=True, errors="replace",
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=False,
            ).stdout
            for line in logs.splitlines():
                log(f"{slot} | {line}")
            raise RuntimeError(f"{slot} did not pass the HTTP health check")

        with ops_lock:
            previous = served(slot)
            run(*TAILSCALE, "serve", "--bg", f"--https={port}", local_url)
            pending = state_file(slot).with_suffix(".tmp")
            pending.write_text(json.dumps({
                "sha": sha, "url": site_url, "name": name, "image": image,
            }) + "\n")
            pending.replace(state_file(slot))
            publish_routes()
            if previous and previous["name"] != name:
                docker_remove("container", previous["name"])
                docker_remove("image", previous["image"])
    except Exception:
        docker_remove("container", name)
        raise
    log(
        f"Ready: {site_url} ({sha}) build {built - started:.0f}s, "
        f"total {time.monotonic() - started:.0f}s"
    )


def remove_preview(slot):
    """Take down a preview whose PR closed, lost its label, or became a draft."""
    previous = served(slot)
    run(*TAILSCALE, "serve", f"--https={port_for(slot)}", "off")
    if previous:
        docker_remove("container", previous["name"])
        docker_remove("image", previous["image"])
    state_file(slot).unlink(missing_ok=True)
    with git_lock:
        subprocess.run(
            ["git", "--git-dir", str(SOURCE), "update-ref", "-d", f"refs/csii/{slot}"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
        )
    log(f"Removed {slot}")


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
    login = github("GET", "/user")[0]["login"]
    comments = github("GET", f"/repos/{REPO}/issues/{number}/comments?per_page=100")[0]
    mine = next(
        (c for c in comments if c["user"]["login"] == login and c["body"].startswith(COMMENT_MARKER)),
        None,
    )
    if mine is None:
        github("POST", f"/repos/{REPO}/issues/{number}/comments", {"body": body})
    elif mine["body"] != body:
        github("PATCH", f"/repos/{REPO}/issues/comments/{mine['id']}", {"body": body})


class Syncer:
    def __init__(self, previews_enabled):
        self.previews_enabled = previews_enabled
        self.lock = threading.Lock()  # guards building, failed and first_seen
        self.building = {}  # slot -> commit being built
        self.failed = {}  # slot -> (commit, monotonic time of the failure)
        self.first_seen = {}  # slot -> (commit, monotonic time a poll first saw it)
        self.any_failed = False
        self.previews = None  # slot -> commit, from the last complete PR list
        self.pulls_heads = None  # PR refs when that list was read
        self.pulls_at = float("-inf")
        self.commented = {}  # slot -> (commit, monotonic time of the last try)
        self.staging_pool = ThreadPoolExecutor(1, thread_name_prefix="staging")
        self.preview_pool = ThreadPoolExecutor(PREVIEW_BUILDS, thread_name_prefix="preview")

    def step(self):
        """One poll. Returns how many builds it started."""
        heads = remote_heads()
        started = self.submit("staging", heads["refs/heads/main"])
        if not self.previews_enabled:
            return started
        try:
            self.refresh_previews(heads)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
            log(f"Could not read the PR list: {error}", error=True)
        if self.previews is None:
            return started
        for slot, sha in sorted(self.previews.items(), key=lambda item: int(item[0][3:])):
            started += self.submit(slot, sha)
        self.comment_ready()
        return started

    def refresh_previews(self, heads):
        pr_heads = {ref: sha for ref, sha in heads.items() if ref.startswith("refs/pull/")}
        has_token = GITHUB_TOKEN.exists()
        age = time.monotonic() - self.pulls_at
        # A push to any PR, or a labeled PR whose listed commit differs from
        # its ref, means the list is out of date. Anonymous reads stay rarer.
        changed = pr_heads != self.pulls_heads or (self.previews is not None and any(
            pr_heads.get(remote_ref(slot)) != sha for slot, sha in self.previews.items()
        ))
        interval = PULLS_REFRESH_SECONDS if has_token else PULLS_REFRESH_SECONDS_NO_TOKEN
        if age < interval and not (changed and (has_token or age >= 60)):
            return
        self.previews = preview_pull_requests()
        self.pulls_heads = pr_heads
        self.pulls_at = time.monotonic()
        for slot in set(self.commented) - set(self.previews):
            del self.commented[slot]
        with self.lock:
            gone = [
                file.stem for file in STATE.glob("pr-*.json")
                if file.stem not in self.previews and file.stem not in self.building
            ]
        # Also retry the routes after a failed gateway run, so a preview whose
        # DNS failed still gets its link and comment.
        if gone or not routes_ready:
            with ops_lock:
                for slot in gone:
                    try:
                        remove_preview(slot)
                    except (subprocess.SubprocessError, OSError, ValueError) as error:
                        log(f"{slot}: cleanup failed: {error}", error=True)
                publish_routes()

    def submit(self, slot, sha):
        now = time.monotonic()
        with self.lock:
            if self.first_seen.get(slot, (None,))[0] != sha:
                self.first_seen[slot] = (sha, now)
            if slot in self.building:
                return 0
            current = served(slot)
            if current and current["sha"] == sha:
                return 0
            failed = self.failed.get(slot)
            if failed and failed[0] == sha and now - failed[1] < RETRY_FAILED_SECONDS:
                return 0
            if slot != "staging" and sum(s != "staging" for s in self.building) >= PREVIEW_BUILDS:
                return 0
            self.building[slot] = sha
        pool = self.staging_pool if slot == "staging" else self.preview_pool
        pool.submit(self.build, slot, sha)
        return 1

    def build(self, slot, sha):
        try:
            fetched = fetch(remote_ref(slot), f"refs/csii/{slot}")
            if fetched != sha:
                # GitHub's API and refs disagree for a moment after a push; the
                # next poll asks again.
                log(f"{slot}: GitHub lists {sha[:12]} but the ref is at {fetched[:12]}; retrying")
                return
            deploy(slot, sha)
            with self.lock:
                self.failed.pop(slot, None)
                seen = self.first_seen.get(slot)
            if seen and seen[0] == sha:
                log(f"{slot}: {sha[:12]} live {time.monotonic() - seen[1]:.0f}s after it was first seen")
        except Exception as error:  # a worker must report every failure, then carry on
            log(f"{slot}: {sha[:12]} failed: {error!r}", error=True)
            with self.lock:
                self.failed[slot] = (sha, time.monotonic())
                self.any_failed = True
        finally:
            with self.lock:
                self.building.pop(slot, None)

    def comment_ready(self):
        """Post or update the preview link once its route and DNS record exist."""
        if not routes_ready:
            return
        now = time.monotonic()
        for slot in self.previews:
            current = served(slot)
            if not current:
                continue
            tried = self.commented.get(slot)
            if tried and tried[0] == current["sha"] and (
                tried[1] is None or now - tried[1] < RETRY_COMMENT_SECONDS
            ):
                continue
            try:
                comment_preview(slot.removeprefix("pr-"), current["sha"])
                self.commented[slot] = (current["sha"], None)
            except (OSError, ValueError, KeyError) as error:
                log(f"{slot}: comment failed: {error}", error=True)
                self.commented[slot] = (current["sha"], now)

    def busy(self):
        with self.lock:
            return bool(self.building)

    def shutdown(self):
        # Builds in progress finish and go live; nothing new starts.
        self.staging_pool.shutdown(wait=True)
        self.preview_pool.shutdown(wait=True)


def hold_deploy_lock(wait):
    """One sync process at a time, the service or a manual run."""
    handle = open(STATE / "deploy.lock", "a")
    try:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        if not wait:
            sys.exit("Another sync holds deploy.lock")
        log("Waiting for the running sync to finish")
        fcntl.flock(handle, fcntl.LOCK_EX)
    return handle


def main():
    os.umask(0o077)
    watch = "--watch" in sys.argv
    lock = hold_deploy_lock(wait=watch)  # noqa: F841 (held until exit)
    if not SOURCE.exists():
        git("init", "--bare", "-q")
        git("remote", "add", "origin", REMOTE)

    syncer = Syncer(previews_enabled="--staging-only" not in sys.argv)
    stop = threading.Event()
    signal.signal(signal.SIGTERM, lambda *_: stop.set())
    signal.signal(signal.SIGINT, lambda *_: stop.set())
    try:
        while not stop.is_set():
            try:
                started = syncer.step()
            except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
                log(f"Poll failed: {error}", error=True)
                started = 0
            if not watch and not started and not syncer.busy():
                break
            stop.wait(POLL_SECONDS if watch else 5)
    finally:
        if stop.is_set():
            log("Stopping: waiting for running builds to finish")
        syncer.shutdown()
    if not watch and syncer.any_failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
