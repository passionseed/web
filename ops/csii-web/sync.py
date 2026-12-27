#!/usr/bin/env python3
"""Build trusted PassionSeed web commits and serve them privately on CSII.

The service runs `sync.py --watch`. Every 15 seconds it asks GitHub for the
current commits with one `git ls-remote`, and starts a build as soon as staging
or a PR preview needs one. Every open PR from this repository gets a preview,
drafts included, the way Vercel does it (see preview_pull_requests for the
exceptions). Staging has its own worker and previews share one more, so at
most two builds run at once and staging never waits for a preview. The most
recently pushed PR builds first, and a push to a PR whose previous commit is
still building cancels that build. The GitHub API (the PR list and its labels)
is read only when a PR ref moved or once a minute. A slot that already serves
the wanted commit is never rebuilt, unless its container stopped running or
someone adds the `csii-redeploy` label.

Each commit's progress shows on GitHub as it happens (see Reports): a
deployment with a "View deployment" button, a commit status in the PR's
checks, and one comment on the PR that goes from queued to building to the
link, or to the failed build's last log lines.

CSII's disk is a spinning disk, so a build happens in RAM: each slot keeps a
work directory under /dev/shm with its source, node_modules, pnpm store and
Turbopack cache, and the next build of that slot starts warm. All of them
together stay within RAM_BUDGET; the least recently used are dropped first,
and a build that still does not fit runs on disk instead. Only the trimmed
standalone server (about 200 MB, not node_modules) is copied to disk, and the
slot's container serves it from there, so a reboot that empties /dev/shm costs
one cold build, never a deployment. The previous deployment of each slot is
kept on disk for `--rollback`.

`sync.py` without `--watch` makes one pass, waits for its builds, and exits.
`--staging-only` skips previews. `sync.py --rollback <slot>` puts the slot's
previous deployment back and holds the newer commit until another one lands.
"""

from collections import deque
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import stat
import subprocess
import sys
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
# Every open same-repository PR gets a preview, except bot PRs (dependency
# bumps) and PRs nobody touched for PREVIEW_IDLE_DAYS. `csii-preview` brings
# one of those back, `no-preview` opts any PR out, and `csii-redeploy`
# rebuilds the PR's commit now (the service removes that label again).
PREVIEW_LABEL = "csii-preview"
OPT_OUT_LABEL = "no-preview"
REDEPLOY_LABEL = "csii-redeploy"
PREVIEW_IDLE_DAYS = 7
# A closed PR's link keeps working this long: merged ones send people to the
# same page on staging, the rest get a "this preview was closed" page.
CLOSED_KEEP_DAYS = 30
CLOSED_PREVIEWS = STATE / "closed-previews.json"
CLOSED_REFRESH_SECONDS = 600
GITHUB_TOKEN = STATE / "github.token"
# GitHub deployment per slot and commit, so a restart keeps reporting to it.
DEPLOYMENTS = STATE / "github-deployments.json"
LOG_TAIL_LINES = 60  # of a failed build, in its PR comment
COMMENT_MARKER = "<!-- csii-preview -->"
NAME = "passionseed-csii"  # image, container and work directory prefix
# Marketing renders (more than half the tree's bytes) that the app never
# reads. They stay out of every build.
ARCHIVE_EXCLUDE = (":(exclude)output",)

GIB = 2**30
POLL_SECONDS = 15
# Labels, drafts and closed PRs do not move a ref, so the PR list is also
# re-read on a timer. Without a token GitHub allows 60 requests an hour.
PULLS_REFRESH_SECONDS = 60
PULLS_REFRESH_SECONDS_NO_TOKEN = 300
# Builds run side by side, as on Vercel: staging in its own worker, up to
# PREVIEW_BUILDS previews beside it. Past the first, a build starts only while
# the machine has memory for it (Syncer.memory_allows): CSII is shared and its
# swap is small. Two warm builds side by side take as long as one alone
# (78 s each on 14 Dec) and lower MemAvailable by about 19 GiB together.
PREVIEW_BUILDS = 3
BUILD_RESERVE = 10 * GIB  # MemAvailable one more build may take
RETRY_FAILED_SECONDS = 15 * 60
RETRY_COMMENT_SECONDS = 5 * 60
BUILD_TIMEOUT_SECONDS = 1800
# A just-built runtime is in the page cache and answers in seconds. An older
# one (a rollback, say) is read back from the busy spinning disk first: 98 s
# on 1 Dec under load.
HEALTH_TIMEOUT_SECONDS = 180

# /dev/shm is shared with everyone on CSII.
RAM_WORK = Path("/dev/shm") / f"{NAME}-{os.getuid()}"
RAM_BUDGET = 40 * GIB  # every work directory under RAM_WORK together, while builds run
RAM_IDLE_BUDGET = 20 * GIB  # what idle work directories may keep once builds end
RAM_PER_BUILD = 5 * GIB  # room one build may add (a cold build adds ~4 GiB)
SHM_KEEP_FREE = 16 * GIB  # /dev/shm space and MemAvailable left for others
CACHE_MAX = 3 * GIB  # a slot's .next/cache past this starts again empty
DISK_WORK = STATE / "work"
RUNTIMES = STATE / "runtime"
BUILD_CPUS = "16"
BUILD_MEMORY = "20g"
RUNTIME_LIMITS = ("--cpus", "2", "--memory", "2g", "--pids-limit", "256")
HARDENING = ("--cap-drop", "ALL", "--security-opt", "no-new-privileges")
# The app's public settings come from app.env (installed by the operator, mode
# 600), as on Vercel: with the real Supabase URL and anon key, staging and
# previews can sign in and read data like production. Only these public keys
# are read from it. Every PR's code runs with them, so a server secret such as
# SUPABASE_SERVICE_ROLE_KEY must never reach a build; any other key is ignored.
# Without app.env, placeholders: public pages work, login does not.
APP_ENV_FILE = STATE / "app.env"
APP_ENV_DEFAULTS = {
    "NEXT_PUBLIC_SUPABASE_URL": "https://placeholder.invalid",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY": "placeholder-anon-key",
}
# Runs in the builder container, in the slot's work directory (/w). A build
# that fails with a warm Turbopack cache runs once more from an empty one; if
# that fails too, the commit is broken and the warm cache is kept for the next.
BUILD_SCRIPT = """
pnpm install --frozen-lockfile --prefer-offline --store-dir /w/store \
    --config.confirmModulesPurge=false
pnpm build && exit 0
[ -d .next/cache ] || exit 1
echo "Build failed with a warm cache; retrying from an empty one"
rm -rf /w/cache.kept && mv .next/cache /w/cache.kept && rm -rf .next
if pnpm build; then rm -rf /w/cache.kept; exit 0; fi
rm -rf .next/cache && mkdir -p .next && mv /w/cache.kept .next/cache
exit 1
"""

output_lock = threading.Lock()
git_lock = threading.Lock()  # one fetch at a time in the shared bare repository
ops_lock = threading.Lock()  # Tailscale Serve, slot records, routes and cleanup
image_lock = threading.Lock()
etags = {}
routes_ready = False
# A build thread keeps its recent log lines here, for its failure report.
build_log = threading.local()


class Cancelled(Exception):
    """A newer commit replaced the one this build was for."""


def log(message, error=False):
    with output_lock:
        stream = sys.stderr if error else sys.stdout
        stream.write(f"{message}\n")
        stream.flush()
    lines = getattr(build_log, "lines", None)
    if lines is not None:
        lines.append(message)


def run(*args, capture=False, **kwargs):
    result = subprocess.run(
        [str(arg) for arg in args], check=True, text=True, capture_output=capture, **kwargs,
    )
    return result.stdout.strip() if capture else None


def run_logged(prefix, *args, timeout, on_timeout=None):
    """Run a command and copy its output to the journal, each line tagged with
    the slot, so concurrent builds stay readable."""
    args = [str(arg) for arg in args]
    with subprocess.Popen(
        args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace",
    ) as process:
        def kill():
            log(f"{prefix} | timed out after {timeout}s", error=True)
            if on_timeout:
                on_timeout()
            process.kill()

        killer = threading.Timer(timeout, kill)
        killer.start()
        try:
            for line in process.stdout:
                log(f"{prefix} | {line.rstrip()}")
        finally:
            killer.cancel()
        if process.wait() != 0:
            raise subprocess.CalledProcessError(process.returncode, args)


def quiet(*args):
    """Best effort: cleanup must never roll back a healthy deployment."""
    return subprocess.run(
        [str(arg) for arg in args], stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, check=False,
    ).returncode == 0


def git(*args, **kwargs):
    return run("git", "--git-dir", SOURCE, *args, **kwargs)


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


def github_time(text):
    return datetime.strptime(text, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def wants_preview(pull, now):
    """Every open PR from this repository, drafts and any base branch
    included, like a Vercel preview. Not a fork (its code is not ours to run),
    not one labeled `no-preview`, and, unless labeled `csii-preview`, not a bot's
    and not one idle for PREVIEW_IDLE_DAYS, so dependency bumps and forgotten
    PRs do not fill CSII's RAM and disk."""
    labels = {label["name"] for label in pull["labels"]}
    if (pull["head"]["repo"] or {}).get("full_name") != REPO or OPT_OUT_LABEL in labels:
        return False
    if PREVIEW_LABEL in labels:
        return True
    updated = github_time(pull["updated_at"])
    return pull["user"]["type"] != "Bot" and now - updated < timedelta(days=PREVIEW_IDLE_DAYS)


def preview_pull_requests():
    """The PRs that get a preview (slot -> head commit), and those of them
    labeled `csii-redeploy`."""
    # Fetch the full list before using it for cleanup.
    previews, redeploy = {}, set()
    now = datetime.now(timezone.utc)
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
            if not wants_preview(pull, now):
                continue
            slot = f"pr-{pull['number']}"
            previews[slot] = pull["head"]["sha"]
            if any(label["name"] == REDEPLOY_LABEL for label in pull["labels"]):
                redeploy.add(slot)
        next_page = re.search(r'<([^>]+)>; rel="next"', link)
        url = next_page[1] if next_page else None
    return previews, redeploy


def closed_pull_requests(now):
    """PRs from this repository closed in the last CLOSED_KEEP_DAYS (slot ->
    what the gateway needs to answer their old link). Sorted by last update,
    newest first, and a PR is never updated before it closes, so the listing
    stops at the first PR updated before the cutoff."""
    cutoff = now - timedelta(days=CLOSED_KEEP_DAYS)
    closed = {}
    url = (f"https://api.github.com/repos/{REPO}/pulls"
           "?state=closed&sort=updated&direction=desc&per_page=100")
    while url:
        pulls, link = github("GET", url)
        for pull in pulls:
            if github_time(pull["updated_at"]) < cutoff:
                return closed
            if (pull["head"]["repo"] or {}).get("full_name") != REPO:
                continue
            if not pull["closed_at"] or github_time(pull["closed_at"]) < cutoff:
                continue
            merged = bool(pull["merged_at"])
            closed[f"pr-{pull['number']}"] = {
                "base": pull["base"]["ref"],
                "closed_at": pull["closed_at"],
                "merged": merged,
                "merge_sha": pull["merge_commit_sha"] if merged else None,
            }
        next_page = re.search(r'<([^>]+)>; rel="next"', link)
        url = next_page[1] if next_page else None
    return closed


def save_closed_previews(closed):
    """Write CLOSED_PREVIEWS for the gateway. True when it changed."""
    text = json.dumps(closed, indent=1, sort_keys=True) + "\n"
    if CLOSED_PREVIEWS.exists() and CLOSED_PREVIEWS.read_text() == text:
        return False
    pending = CLOSED_PREVIEWS.with_suffix(".tmp")
    pending.write_text(text)
    pending.replace(CLOSED_PREVIEWS)
    return True


def remove_label(number, label):
    """True once the label is off the PR (already gone counts)."""
    try:
        github("DELETE", f"/repos/{REPO}/issues/{number}/labels/{label}")
    except HTTPError as error:
        if error.code != 404:
            raise
    return True


def port_for(slot):
    if slot == "staging":
        return STAGING_PORT
    port = 20000 + int(slot.removeprefix("pr-"))
    if port > 65535:
        raise ValueError(f"No preview port for {slot}")
    return port


def site_url_for(slot):
    return f"https://{TAILSCALE_HOST}:{port_for(slot)}"


def public_url(slot):
    """The link reviewers open: Cloudflare when its DNS is set up, else the tailnet."""
    if slot == "staging":
        return "https://staging.passionseed.org/"
    if (STATE / "cloudflare-dns.json").exists():
        return f"https://pr-{slot.removeprefix('pr-')}.passionseed.org/"
    return f"{site_url_for(slot)}/"


def remote_ref(slot):
    return "refs/heads/main" if slot == "staging" else f"refs/pull/{slot.removeprefix('pr-')}/head"


def state_file(slot):
    return STATE / f"{slot}.json"


app_env_ignored = set()


def app_env_values():
    values = dict(APP_ENV_DEFAULTS)
    try:
        lines = APP_ENV_FILE.read_text().splitlines()
    except FileNotFoundError:
        lines = []
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, _, value = line.removeprefix("export ").partition("=")
        key, value = key.strip(), value.strip().strip("\"'")
        if key not in APP_ENV_DEFAULTS:
            if key not in app_env_ignored:  # every poll reads the file: say it once
                app_env_ignored.add(key)
                log(f"app.env: ignoring {key}; builds only get public settings", error=True)
            continue
        if value:
            values[key] = value
    return values


def app_env():
    """docker --env arguments for the app, and a hash of them. NEXT_PUBLIC_
    values are compiled into the build, so a slot built with other values
    is rebuilt (see Syncer.submit)."""
    values = app_env_values()
    digest = hashlib.sha256(json.dumps(values, sort_keys=True).encode()).hexdigest()[:12]
    args = ["--env", "NEXT_TELEMETRY_DISABLED=1"]
    for key, value in values.items():
        args += ["--env", f"{key}={value}"]
    return tuple(args), digest


def served(slot):
    """The deployment a slot serves now, or None."""
    try:
        return json.loads(state_file(slot).read_text())
    except FileNotFoundError:
        return None


def container_alive(name):
    """False only when Docker says the container is gone, stopped or
    restarting; an unreachable Docker daemon counts as alive."""
    result = subprocess.run(
        ["docker", "inspect", "--format", "{{.State.Status}}", name],
        capture_output=True, text=True, check=False,
    )
    if result.returncode != 0:
        return "no such" not in result.stderr.lower()
    return result.stdout.strip() == "running"


def publish_routes():
    # Routing and DNS problems are logged by the gateway script and must not
    # stop the next build. True means the routes and DNS records are in place.
    global routes_ready
    result = subprocess.run([sys.executable, "cloudflare-gateway.py"], cwd=STATE, check=False)
    routes_ready = result.returncode == 0
    return routes_ready


def node_image():
    """The build and runtime image, tagged with a hash of the installed
    Dockerfile and built once."""
    dockerfile = STATE / "Dockerfile"
    tag = f"{NAME}-node:{hashlib.sha256(dockerfile.read_bytes()).hexdigest()[:12]}"
    with image_lock:
        if not quiet("docker", "image", "inspect", tag):
            log(f"Building {tag}")
            with dockerfile.open("rb") as stdin:
                subprocess.run(
                    ["docker", "build", "--quiet", "--tag", tag, "-"], stdin=stdin,
                    stdout=subprocess.DEVNULL, check=True, timeout=900,
                )
    return tag


def remove_tree(path):
    path = Path(path)
    if not path.exists() and not path.is_symlink():
        return
    if not quiet("rm", "-rf", "--", path):
        # A package can ship read-only directories.
        quiet("chmod", "-R", "u+rwX", path)
        quiet("rm", "-rf", "--", path)


def real_dir(base, *parts):
    """`base/parts...` if each step below `base` is a real directory, else None.

    A build can leave anything in its work directory, symlinks to the host's
    files included, so the host never follows a path there without this."""
    path = Path(base)
    for part in parts:
        path = path / part
        try:
            if not stat.S_ISDIR(os.lstat(path).st_mode):
                return None
        except FileNotFoundError:
            return None
    return path


def escaping_link(root):
    """The first symlink under `root` that resolves outside it, or None."""
    root = os.path.realpath(root)
    for directory, dirs, files in os.walk(root):
        for name in dirs + files:
            path = os.path.join(directory, name)
            if os.path.islink(path) and os.path.commonpath(
                [os.path.realpath(path), root]
            ) != root:
                return path
    return None


MANIFEST = ".csii-files.json"  # relative path -> sha256 of every file in a runtime


def copy_runtime(source, dest, previous=None, skip=()):
    """Copy the tree at `source` (in RAM) to `dest` (on disk), symlinks as
    symlinks. A file whose content matches the previous runtime's manifest
    becomes a hard link to it, so a warm deploy writes only what changed and
    never reads the previous runtime back from the slow disk. `skip` lists
    relative directories to leave out."""
    known = {}
    if previous:
        try:
            known = json.loads((previous / MANIFEST).read_text())
        except (OSError, ValueError):
            known = {}
    files, linked = {}, 0
    dest.mkdir()
    for directory, dirs, names in os.walk(source):
        relative = os.path.relpath(directory, source)
        target = dest / relative
        for name in list(dirs):
            path = os.path.join(directory, name)
            if os.path.normpath(os.path.join(relative, name)) in skip:
                dirs.remove(name)
            elif os.path.islink(path):  # os.walk lists it here but never enters it
                os.symlink(os.readlink(path), target / name)
            else:
                (target / name).mkdir()
        for name in names:
            path = os.path.join(directory, name)
            mode = os.lstat(path).st_mode
            if stat.S_ISLNK(mode):
                os.symlink(os.readlink(path), target / name)
                continue
            if not stat.S_ISREG(mode):
                continue
            key = os.path.normpath(os.path.join(relative, name))
            with open(path, "rb") as file:
                files[key] = hashlib.file_digest(file, "sha256").hexdigest()
            if known.get(key) == files[key]:
                try:
                    os.link(previous / key, target / name)
                    linked += 1
                    continue
                except OSError:
                    pass
            shutil.copy2(path, target / name, follow_symlinks=False)
    (dest / MANIFEST).write_text(json.dumps(files))
    return linked, len(files)


def disk_usage(path):
    """Bytes under `path`, counting each hard-linked file once."""
    result = subprocess.run(
        ["du", "-sx", "--block-size=1", str(path)],
        capture_output=True, text=True, check=False,
    )
    # du exits 1 when a running build deletes a file under it; the total stands.
    try:
        return int(result.stdout.split()[0])
    except (IndexError, ValueError):
        return 0


def memory_available():
    with open("/proc/meminfo") as meminfo:
        for line in meminfo:
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) * 1024
    return 0


class Workspaces:
    """Where each slot builds: a directory in RAM when the budget allows, on
    disk otherwise. A slot's directory outlives its build, so the next build of
    that slot reuses node_modules, the pnpm store and the Turbopack cache."""

    def __init__(self):
        self.lock = threading.Lock()
        self.active = {}  # slot -> work directory of a build in progress

    def claim(self, slot):
        with self.lock:
            work = self._ram(slot) or DISK_WORK / slot
            # A slot keeps one work directory; a copy on the other side is stale.
            remove_tree((DISK_WORK if work.parent == RAM_WORK else RAM_WORK) / slot)
            if not work.exists():
                self._seed(work)
            os.utime(work)  # least recently used goes first
            self.active[slot] = work
            return work

    def release(self, slot):
        with self.lock:
            self.active.pop(slot, None)
            self._trim()

    def _trim(self):
        """Builds side by side may fill RAM_BUDGET; once they end, idle preview
        directories go, longest unused first, until RAM_IDLE_BUDGET is left.
        Staging's stays warm."""
        if not RAM_WORK.is_dir():
            return
        idle = sorted(
            (work for work in RAM_WORK.iterdir() if work.name not in self.active and work.name != "staging"),
            key=lambda work: work.stat().st_mtime,
        )
        used = disk_usage(RAM_WORK)
        while idle and used > RAM_IDLE_BUDGET:
            victim = idle.pop(0)
            size = disk_usage(victim)
            log(f"{victim.name}: freeing RAM after the builds: removing its work directory")
            remove_tree(victim)
            used -= size

    def remove(self, slot):
        with self.lock:
            if slot not in self.active:
                remove_tree(RAM_WORK / slot)
                remove_tree(DISK_WORK / slot)

    def _ram(self, slot):
        try:
            RAM_WORK.mkdir(mode=0o700, exist_ok=True)
            RAM_WORK.chmod(0o700)
        except OSError as error:
            log(f"{slot}: no RAM work directory ({error}); building on disk", error=True)
            return None
        building = sum(work.parent == RAM_WORK for work in self.active.values())
        while True:
            used = disk_usage(RAM_WORK)
            room = min(shutil.disk_usage(RAM_WORK).free, memory_available()) - SHM_KEEP_FREE
            needed = RAM_PER_BUILD * (building + 1)
            if used + needed <= RAM_BUDGET and room >= RAM_PER_BUILD:
                return RAM_WORK / slot
            # A preview never pushes out staging, which must stay warm.
            idle = [
                work for work in RAM_WORK.iterdir()
                if work.name not in (slot, *self.active)
                and (slot == "staging" or work.name != "staging")
            ]
            if not idle:
                log(
                    f"{slot}: RAM budget full ({used / GIB:.1f} GiB used, "
                    f"{room / GIB:.1f} GiB spare on the machine); building on disk",
                    error=True,
                )
                return None
            victim = min(idle, key=lambda work: work.stat().st_mtime)  # longest unused
            log(f"{slot}: freeing RAM: removing {victim.name}'s work directory")
            remove_tree(victim)

    def _seed(self, work):
        """Start a new preview's work directory with a copy of staging's
        Turbopack cache, so its first build is warm too. Every build sees its
        work directory at /w, so the cache's paths still match. Nothing flows
        the other way, and nothing is shared: a PR cannot reach staging's files."""
        work.mkdir(mode=0o700, parents=True)
        donor = work.parent / "staging"
        cache = real_dir(donor, "app", ".next", "cache")
        if work.name == "staging" or "staging" in self.active or cache is None:
            return
        try:
            (work / "app" / ".next").mkdir(parents=True)
            run("cp", "-a", cache, work / "app" / ".next" / "cache")
        except BaseException:
            remove_tree(work)
            raise
        log(f"{work.name}: new work directory starts from staging's build cache")


WORKSPACES = Workspaces()


def refresh_source(work, sha):
    """Replace the source in `work/app` with the commit's tracked tree, keeping
    node_modules and .next/cache."""
    app, fresh = work / "app", work / "app.new"
    for leftover in (fresh, work / "cache.kept", work / "runtime"):
        remove_tree(leftover)
    fresh.mkdir()
    # Only the tracked tree enters the build. Dockerfile and deployment scripts
    # are installed by the operator, outside the tree a PR can change.
    command = ["git", "--git-dir", str(SOURCE), "archive", sha, "--", ".", *ARCHIVE_EXCLUDE]
    with subprocess.Popen(command, stdout=subprocess.PIPE) as archive:
        subprocess.run(["tar", "-xf", "-", "-C", str(fresh)], stdin=archive.stdout, check=True)
    if archive.returncode != 0:
        raise subprocess.CalledProcessError(archive.returncode, command)
    # Tracked files never stand where the build's own directories go.
    remove_tree(fresh / "node_modules")
    remove_tree(fresh / ".next")
    for kept in (("node_modules",), (".next", "cache")):
        source = real_dir(work, "app", *kept)
        if source is None:
            continue
        if kept[-1] == "cache" and disk_usage(source) > CACHE_MAX:
            log(f"{work.name}: .next/cache passed {CACHE_MAX // GIB} GiB; starting it again")
            continue
        if len(kept) > 1:
            (fresh / kept[0]).mkdir(exist_ok=True)
        source.rename(fresh.joinpath(*kept))
    remove_tree(app)
    fresh.rename(app)
    for directory in ("home", "tmp"):
        (work / directory).mkdir(exist_ok=True)


def build(slot, work, site_url):
    """pnpm install and next build in a throwaway container that sees only
    the slot's work directory."""
    builder = f"{NAME}-build-{slot}"
    quiet("docker", "rm", "-f", builder)
    run_logged(
        slot, "docker", "run", "--rm", "--name", builder,
        "--user", f"{os.getuid()}:{os.getgid()}",
        "--cpus", BUILD_CPUS, "--memory", BUILD_MEMORY, "--pids-limit", "8192", *HARDENING,
        "--mount", f"type=bind,src={work},dst=/w", "--workdir", "/w/app",
        "--env", "HOME=/w/home", "--env", "TMPDIR=/w/tmp", "--env", "CSII_STANDALONE=1",
        "--env", "CIRCLE_NODE_TOTAL=7", "--env", f"NEXT_PUBLIC_SITE_URL={site_url}",
        *app_env()[0],
        node_image(), "sh", "-ec", BUILD_SCRIPT,
        timeout=BUILD_TIMEOUT_SECONDS, on_timeout=lambda: quiet("docker", "rm", "-f", builder),
    )


def install_runtime(work, slot, sha, current):
    """Copy what the server needs to disk and return its deployment record.

    With standalone output that is server.js and the traced files, plus
    public/ and .next/static. Files unchanged since the slot's current
    deployment are hard links to it, so a warm deploy writes megabytes to the
    slow disk, not the whole server. A commit from before next.config.mjs knew
    CSII_STANDALONE has no standalone output, so its whole app is copied:
    slow, but it runs."""
    runtime = RUNTIMES / f"{slot}-{sha[:12]}-{time.time_ns()}"
    partial = runtime.with_name(f"{runtime.name}.partial")
    staged = work / "runtime"
    RUNTIMES.mkdir(mode=0o700, exist_ok=True)
    remove_tree(partial)
    remove_tree(staged)
    previous = None
    if current and current.get("runtime"):
        previous = Path(current["runtime"])
        if previous.parent != RUNTIMES or not real_dir(previous):
            previous = None
    standalone = real_dir(work, "app", ".next", "standalone")
    try:
        if standalone and os.path.isfile(standalone / "server.js") \
                and not os.path.islink(standalone / "server.js"):
            # Assemble the runtime in RAM by renaming, then copy it once.
            standalone.rename(staged)
            for part in (("public",), (".next", "static")):
                source = real_dir(work, "app", *part)
                parent = real_dir(staged, *part[:-1])
                if source is None:
                    continue
                if parent is None:
                    raise RuntimeError(f"Unexpected standalone layout at {'/'.join(part)}")
                remove_tree(parent / part[-1])
                source.rename(parent / part[-1])
            source, skip = staged, ()
            command = ["node", "server.js"]
        else:
            log(f"{slot}: no standalone output (branch is behind main); copying the whole app")
            source, skip = work / "app", (".next/cache",)
            command = ["node", "node_modules/next/dist/bin/next", "start"]
        linked, total = copy_runtime(source, partial, previous, skip)
        log(f"{slot}: runtime has {total} files, {linked} unchanged since the last deploy")
        # The next deploy hard-links against this runtime, so nothing in it may
        # point at the host's files.
        escape = escaping_link(partial)
        if escape:
            raise RuntimeError(f"Build output links outside its runtime: {escape}")
        if not real_dir(partial, ".next"):
            raise RuntimeError("Build output has no .next directory")
        (partial / ".next" / "cache").mkdir(exist_ok=True)  # a tmpfs in the container
        partial.rename(runtime)
    except BaseException:
        remove_tree(partial)
        raise
    finally:
        remove_tree(staged)
    # "image" names the image the container runs. The runtime is what makes
    # this deployment; the field keeps the record readable by the previous
    # sync.py if CSII ever goes back to it.
    name = f"{NAME}-{slot}-{sha[:12]}"
    if current and current.get("name") == name:
        # A rebuild of the commit the slot serves (a redeploy, or a container
        # that stopped) starts beside it, so it needs a name of its own.
        name = f"{name}-r{int(time.time())}"
    return {
        "sha": sha, "name": name, "env": app_env()[1],
        "runtime": str(runtime), "command": command, "image": node_image(),
    }


def start_container(record, site_url):
    """Start a deployment record on a loopback port; return its URL once it
    answers HTTP."""
    name = record["name"]
    quiet("docker", "rm", "-f", name)
    if "runtime" in record:
        source = [
            "--user", f"{os.getuid()}:{os.getgid()}",
            # Read-only: a deployment cannot change its own files, or files a
            # later deploy hard-links to. Next keeps ISR pages in memory when it
            # cannot write them, and writes its data cache to the tmpfs.
            "--mount", f"type=bind,src={record['runtime']},dst=/app,readonly",
            "--mount", "type=tmpfs,dst=/app/.next/cache,tmpfs-size=268435456,tmpfs-mode=1777",
            "--workdir", "/app",
            "--env", "HOME=/tmp", "--env", "NODE_ENV=production",
            "--env", "HOSTNAME=0.0.0.0", "--env", "PORT=3000",
            node_image(), *record["command"],
        ]
    else:  # an image built by the previous pipeline
        source = [record["image"]]
    run(
        "docker", "run", "--detach", "--name", name, "--restart", "unless-stopped",
        *RUNTIME_LIMITS, *HARDENING, "--publish", "127.0.0.1::3000",
        "--env", f"NEXT_PUBLIC_SITE_URL={site_url}",
        *app_env()[0],
        *source, capture=True,
    )
    local_url = f"http://{run('docker', 'port', name, '3000/tcp', capture=True)}"
    deadline = time.monotonic() + HEALTH_TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        try:
            with urlopen(f"{local_url}/robots.txt", timeout=3) as response:
                if response.status == 200:
                    return local_url
        except OSError:
            pass
        time.sleep(0.25)
    logs = subprocess.run(
        ["docker", "logs", "--tail", "40", name], text=True, errors="replace",
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=False,
    ).stdout
    for line in logs.splitlines():
        log(f"{name} | {line}")
    raise RuntimeError(f"{name} did not pass the HTTP health check")


ARTIFACT_KEYS = ("sha", "name", "runtime", "command", "image", "env")


def artifact(record):
    return {key: record[key] for key in ARTIFACT_KEYS if key in record}


def same_artifact(a, b):
    return bool(a and b) and (a.get("runtime"), a.get("image")) == (b.get("runtime"), b.get("image"))


def delete_artifact(record):
    if record.get("runtime"):  # its image is the shared node image: keep it
        runtime = Path(record["runtime"])
        if runtime.parent == RUNTIMES:
            remove_tree(runtime)
    elif record.get("image"):
        quiet("docker", "image", "rm", record["image"])


def go_live(slot, record, held=None):
    """Start `record`, and only once it answers move the slot to it. The old
    container serves until then; afterwards it stops and its files stay as
    the slot's previous deployment."""
    site_url = site_url_for(slot)
    switched = False
    try:
        local_url = start_container(record, site_url)
        with ops_lock:
            current = served(slot)
            run(*TAILSCALE, "serve", "--bg", f"--https={port_for(slot)}", local_url)
            # A rebuild of the same commit keeps the older previous deployment.
            if current and current["sha"] != record["sha"]:
                previous = artifact(current)
            else:
                previous = (current or {}).get("previous")
            if same_artifact(previous, record):
                previous = None
            state = {**artifact(record), "url": site_url, "previous": previous}
            if held:
                state["held"] = held
            pending = state_file(slot).with_suffix(".tmp")
            pending.write_text(json.dumps(state) + "\n")
            pending.replace(state_file(slot))
            switched = True
            publish_routes()
            if current and current["name"] != record["name"]:
                quiet("docker", "rm", "-f", current["name"])
            for old in (current, (current or {}).get("previous")):
                if old and not any(same_artifact(old, kept) for kept in (record, previous)):
                    delete_artifact(old)
    except BaseException:
        if not switched:
            quiet("docker", "rm", "-f", record["name"])
        raise


def build_memory(slot):
    """Bytes the slot's build container uses now (cgroup v2 memory.current);
    0 before its container starts."""
    try:
        container = subprocess.run(
            ["docker", "inspect", "-f", "{{.Id}}", f"{NAME}-build-{slot}"],
            capture_output=True, text=True, timeout=10, check=True,
        ).stdout.strip()
        return int(Path(f"/sys/fs/cgroup/system.slice/docker-{container}.scope/memory.current").read_text())
    except (OSError, ValueError, subprocess.SubprocessError):
        return 0


def cancel_build(slot):
    """Stop the slot's build container; its build then fails and ends."""
    quiet("docker", "rm", "-f", f"{NAME}-build-{slot}")


def deploy(slot, sha, cancelled=lambda: False):
    """Build `sha` in the slot's work directory, copy its server to disk, and
    move the slot to it once it answers. `cancelled` says whether a newer
    commit replaced this one; it is checked before the build starts, and
    cancel_build stops one that already started."""
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Expected a full commit SHA")
    started = time.monotonic()
    work = WORKSPACES.claim(slot)
    place = "RAM" if work.parent == RAM_WORK else "disk"
    log(f"Building {slot} at {sha} in {place}")
    try:
        refresh_source(work, sha)
        prepared = time.monotonic()
        if cancelled():
            raise Cancelled(sha)
        build(slot, work, site_url_for(slot))
        built = time.monotonic()
        record = install_runtime(work, slot, sha, served(slot))
    finally:
        WORKSPACES.release(slot)
    copied = time.monotonic()
    try:
        go_live(slot, record)
    except BaseException:
        if not same_artifact(served(slot), record):
            delete_artifact(record)
        raise
    log(
        f"Ready: {site_url_for(slot)} ({sha}) built in {place}: source {prepared - started:.0f}s, "
        f"build {built - prepared:.0f}s, copy {copied - built:.0f}s, "
        f"start {time.monotonic() - copied:.0f}s, total {time.monotonic() - started:.0f}s"
    )


def rollback(slot):
    """Serve the slot's previous deployment again. The commit it replaces is
    held: the service does not rebuild it, only a newer commit."""
    current = served(slot)
    previous = current and current.get("previous")
    if not previous:
        sys.exit(f"{slot} has no previous deployment to go back to")
    log(f"Rolling {slot} back from {current['sha'][:12]} to {previous['sha'][:12]}")
    go_live(slot, previous, held=current["sha"])
    log(f"{slot} serves {previous['sha']} again; {current['sha'][:12]} is held")


def remove_preview(slot):
    """Take down a preview whose PR closed, went idle, or was labeled `no-preview`."""
    current = served(slot)
    run(*TAILSCALE, "serve", f"--https={port_for(slot)}", "off")
    if current:
        quiet("docker", "rm", "-f", current["name"])
        delete_artifact(current)
        delete_artifact(current.get("previous") or {})
    state_file(slot).unlink(missing_ok=True)
    WORKSPACES.remove(slot)
    with git_lock:
        quiet("git", "--git-dir", SOURCE, "update-ref", "-d", f"refs/csii/{slot}")
    log(f"Removed {slot}")


def tidy():
    """At startup, before any build: drop leftovers of an interrupted run."""
    for name in run(
        "docker", "ps", "--all", "--quiet", "--filter", f"name={NAME}-build-", capture=True,
    ).split():
        quiet("docker", "rm", "-f", name)
    kept = set()
    for file in STATE.glob("*.json"):
        if re.fullmatch(r"staging|pr-[0-9]+", file.stem):
            record = served(file.stem) or {}
            kept.update(r.get("runtime") for r in (record, record.get("previous") or {}))
    if RUNTIMES.is_dir():
        for runtime in RUNTIMES.iterdir():
            if str(runtime) not in kept:
                remove_tree(runtime)


def clean_log(slot, lines):
    """A failed build's last log lines, fit for a public PR comment."""
    tail = []
    for line in list(lines)[-LOG_TAIL_LINES:]:
        line = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", line).removeprefix(f"{slot} | ")
        tail.append(line[:300].replace("````", "'''"))
    return "\n".join(tail)


class Reports:
    """Tell GitHub what CSII does with each commit, the way Vercel does:

    - a deployment per slot and commit (environment Preview or Staging), which
      puts a "View deployment" button on the PR once it is live;
    - a commit status (`CSII preview` or `CSII staging`) in the PR's checks:
      pending while queued or building, then success or failure;
    - one comment on each PR that goes from queued to building to the link,
      or to the failed build's last log lines. A staging build that fails
      comments once on the PR whose merge it built.

    The calls run one at a time, in order, on their own thread, so a slow
    GitHub never holds up a poll or a build, and every one is best effort.
    They need `github.token` with Pull requests, Deployments and Commit
    statuses (read and write) on this repository."""

    def __init__(self):
        self.lock = threading.Lock()
        self.pool = ThreadPoolExecutor(1, thread_name_prefix="github")
        self.login = None
        self.denied = set()  # kinds of call the token was refused, logged once
        try:
            self.records = json.loads(DEPLOYMENTS.read_text())
        except (OSError, ValueError):
            self.records = {}  # "slot sha" -> {"state", "id", "commented"}

    # What the syncer reports. Each records the new state at once, so a
    # report is never sent twice, and sends it in the background.

    def queued(self, slot, sha):
        self._report(slot, sha, "queued", "Waiting for the builds ahead of it")

    def building(self, slot, sha, live_sha):
        self._report(slot, sha, "in_progress", "Building", live_sha=live_sha)

    def ready(self, slot, sha):
        if self._report(slot, sha, "success", "Live"):
            # The slot no longer serves its older commits.
            for old in self._shas(slot, ("success",), but=sha):
                self._report(slot, old, "inactive", "Replaced by a newer deployment", forget=True)

    def failed(self, slot, sha, lines, live_sha):
        self._report(slot, sha, "failure", "Build failed: see the log lines",
                     log_text=clean_log(slot, lines), live_sha=live_sha)

    def cancelled(self, slot, sha, newer):
        self._report(slot, sha, "inactive", f"Cancelled: {newer[:8]} replaced it",
                     commit_state="error", forget=True)

    def removed(self, slot):
        # A commit still waiting would keep a pending check on the PR forever.
        unfinished = self.unfinished(slot)
        for sha in self._shas(slot):
            self._report(slot, sha, "inactive", "No preview: PR closed, idle or labeled no-preview",
                         commit_state="success" if sha in unfinished else None, forget=True)

    def unfinished(self, slot):
        """Commits of the slot still reported as queued or building."""
        return self._shas(slot, ("queued", "in_progress"))

    def slots(self):
        with self.lock:
            return {key.split(" ")[0] for key in self.records}

    def state(self, slot, sha):
        with self.lock:
            return (self.records.get(f"{slot} {sha}") or {}).get("state")

    def drain(self):
        self.pool.shutdown(wait=True)

    def _shas(self, slot, states=None, but=None):
        with self.lock:
            return [
                key.split(" ")[1] for key, record in self.records.items()
                if key.split(" ")[0] == slot and key.split(" ")[1] != but
                and (states is None or record.get("state") in states)
            ]

    def _save(self):
        pending = DEPLOYMENTS.with_suffix(".tmp")
        pending.write_text(json.dumps(self.records) + "\n")
        pending.replace(DEPLOYMENTS)

    def _report(self, slot, sha, state, description, commit_state=None, log_text=None,
                live_sha=None, forget=False):
        key = f"{slot} {sha}"
        with self.lock:
            record = self.records.get(key)
            if record and record["state"] == state:
                return False
            if forget and not record:
                return False
            record = self.records.setdefault(key, {})
            record["state"] = state
            self._save()
        if GITHUB_TOKEN.exists():
            self.pool.submit(
                self._send, slot, sha, state, description, commit_state, log_text, live_sha, forget,
            )
        elif forget:
            self._drop(key, state)
        return True

    def _drop(self, key, state):
        """Forget a record, unless a newer report changed it since."""
        with self.lock:
            if (self.records.get(key) or {}).get("state") == state:
                del self.records[key]
                self._save()

    def _send(self, slot, sha, state, description, commit_state, log_text, live_sha, forget):
        key = f"{slot} {sha}"
        try:
            with self.lock:
                record = dict(self.records.get(key) or {})
            # Each part on its own: a token without Deployments or Commit
            # statuses permission must not stop the comment.
            if "id" not in record and not forget:
                deployment = self._attempt("deployments", slot, state, sha, lambda: github(
                    "POST", f"/repos/{REPO}/deployments", {
                        "ref": sha,
                        "environment": "Staging" if slot == "staging" else "Preview",
                        "description": f"CSII {slot}",
                        "auto_merge": False,
                        "required_contexts": [],
                        "transient_environment": slot != "staging",
                        "production_environment": False,
                    })[0])
                if deployment:
                    record["id"] = deployment["id"]
                    with self.lock:
                        if key in self.records:
                            self.records[key]["id"] = deployment["id"]
                            self._save()
            link = self._attempt("pull request comments", slot, state, sha, lambda: self._comment(
                slot, sha, state, log_text, live_sha, record))
            url = public_url(slot) if state == "success" else None
            if "id" in record:
                self._attempt("deployments", slot, state, sha, lambda: github(
                    "POST", f"/repos/{REPO}/deployments/{record['id']}/statuses", {
                        "state": state,
                        "description": description[:140],
                        **({"environment_url": url} if url else {}),
                        **({"log_url": link} if link else {}),
                        "auto_inactive": False,
                    }))
            commit_state = commit_state or {
                "queued": "pending", "in_progress": "pending",
                "success": "success", "failure": "failure",
            }.get(state)
            if commit_state:
                target = url or link
                self._attempt("commit statuses", slot, state, sha, lambda: github(
                    "POST", f"/repos/{REPO}/statuses/{sha}", {
                        "state": commit_state,
                        "description": description[:140],
                        "context": "CSII staging" if slot == "staging" else "CSII preview",
                        **({"target_url": target} if target else {}),
                    }))
        finally:
            if forget:
                self._drop(key, state)

    def _attempt(self, what, slot, state, sha, call):
        """Run one GitHub call; log a failure and return None. A permission
        the token lacks is logged once, not on every report."""
        try:
            return call()
        except HTTPError as error:
            if error.code == 403:
                if what not in self.denied:
                    self.denied.add(what)
                    log(f"github.token may not write {what} (HTTP 403); skipping them "
                        "until it can (see DEPLOYMENT_SETUP.md)", error=True)
                return None
            log(f"{slot}: could not report {state} for {sha[:12]} ({what}): {error}", error=True)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
            log(f"{slot}: could not report {state} for {sha[:12]} ({what}): {error}", error=True)
        return None

    def _comment(self, slot, sha, state, log_text, live_sha, record):
        """Update the PR's comment, or for a failed staging build comment on
        the PR it merged. Returns the comment's URL, or None."""
        if slot == "staging":
            if state != "failure" or record.get("commented"):
                return None
            subject = git("log", "-1", "--format=%s", sha, capture=True)
            merged = re.search(r"\(#([0-9]+)\)$", subject)
            if not merged:
                return None
            body = (
                f"**Staging build failed** for this merge, `{sha[:8]}`. "
                f"{f'Staging still serves `{live_sha[:8]}`. ' if live_sha else ''}"
                "It builds again on the next merge, or in 15 minutes.\n\n"
                f"<details><summary>Last lines of the build log</summary>\n\n````\n{log_text}\n````\n</details>"
            )
            comment = github("POST", f"/repos/{REPO}/issues/{merged[1]}/comments", {"body": body})[0]
            with self.lock:
                if f"{slot} {sha}" in self.records:
                    self.records[f"{slot} {sha}"]["commented"] = True
                    self._save()
            return comment["html_url"]
        body = self._preview_body(slot, sha, state, log_text, live_sha)
        return body and self._upsert(slot.removeprefix("pr-"), body)

    def _preview_body(self, slot, sha, state, log_text, live_sha):
        still = (
            f"The preview of `{live_sha[:8]}` still works meanwhile: {public_url(slot)}\n\n"
            if live_sha and live_sha != sha else ""
        )
        if state == "queued":
            return (
                f"{COMMENT_MARKER}\n**Preview queued** for `{sha[:8]}`, after the builds ahead "
                f"of it. This comment updates when it is live.\n\n{still}"
            ).rstrip()
        if state == "in_progress":
            return (
                f"{COMMENT_MARKER}\n**Building a preview** of `{sha[:8]}`. This comment updates "
                f"when it is live, usually about two minutes from now.\n\n{still}"
            ).rstrip()
        if state == "success":
            return (
                f"{COMMENT_MARKER}\n**Preview is ready** for `{sha[:8]}`: {public_url(slot)}\n\n"
                "Sign in with a `@passionseed.org` email and the code Cloudflare sends you. "
                "If the browser says the site can't be found, wait a few minutes and reload. "
                f"To build it again, add the `{REDEPLOY_LABEL}` label. A preview goes away after "
                f"{PREVIEW_IDLE_DAYS} days without activity on the PR; a push or comment brings it back."
            )
        if state == "failure":
            return (
                f"{COMMENT_MARKER}\n**Preview build failed** for `{sha[:8]}`.\n\n{still}"
                f"Push a fix, or add the `{REDEPLOY_LABEL}` label to build the same commit "
                "again now. It also tries again by itself after 15 minutes.\n\n"
                f"<details><summary>Last lines of the build log</summary>\n\n````\n{log_text}\n````\n</details>"
            )
        return None  # a cancelled commit leaves the comment to the newer one

    def _upsert(self, number, body):
        """Keep one comment on the PR; return its URL."""
        if self.login is None:
            self.login = github("GET", "/user")[0]["login"]
        comments = github("GET", f"/repos/{REPO}/issues/{number}/comments?per_page=100")[0]
        mine = next(
            (c for c in comments
             if c["user"]["login"] == self.login and c["body"].startswith(COMMENT_MARKER)),
            None,
        )
        if mine is None:
            return github("POST", f"/repos/{REPO}/issues/{number}/comments", {"body": body})[0]["html_url"]
        if mine["body"] != body:
            github("PATCH", f"/repos/{REPO}/issues/comments/{mine['id']}", {"body": body})
        return mine["html_url"]


class Syncer:
    def __init__(self, previews_enabled):
        self.previews_enabled = previews_enabled
        self.lock = threading.Lock()  # guards building, failed, first_seen, cancel, forced
        self.building = {}  # slot -> commit being built
        self.memory_wait = False  # a preview is waiting for memory (logged once)
        self.failed = {}  # slot -> (commit, monotonic time of the failure)
        self.first_seen = {}  # slot -> (commit, monotonic time a poll first saw it)
        self.cancel = {}  # slot -> commit whose build a newer commit replaced
        self.forced = set()  # slots to rebuild even if live (csii-redeploy)
        self.any_failed = False
        self.previews = None  # slot -> commit, from the last complete PR list
        self.redeploy = set()  # slots labeled csii-redeploy, not handled yet
        self.pulls_heads = None  # PR refs when that list was read
        self.pulls_at = float("-inf")
        self.closed_at = float("-inf")  # when closed-previews.json was last refreshed
        self.closed_skip_logged = False
        self.reports = Reports()
        self.wake = threading.Event()  # a build ended: poll again now
        self.staging_pool = ThreadPoolExecutor(1, thread_name_prefix="staging")
        self.preview_pool = ThreadPoolExecutor(PREVIEW_BUILDS, thread_name_prefix="preview")

    def step(self):
        """One poll. Returns how many builds it started."""
        heads = remote_heads()
        started = self.submit("staging", heads["refs/heads/main"]) == "started"
        if not self.previews_enabled:
            self.report_ready()
            return started
        try:
            self.refresh_previews(heads)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
            log(f"Could not read the PR list: {error}", error=True)
        if self.previews is None:
            return started
        self.take_redeploys()
        # The most recently pushed commit builds first, as on Vercel; PRs seen
        # in the same poll go newest PR first.
        now = time.monotonic()
        for slot, sha in self.previews.items():
            self.note(slot, sha, now)
        with self.lock:
            order = sorted(
                self.previews.items(),
                key=lambda item: (self.first_seen[item[0]][1], int(item[0][3:])),
                reverse=True,
            )
        for slot, sha in order:
            outcome = self.submit(slot, sha)
            started += outcome == "started"
            if outcome == "busy" and not self.reports.state(slot, sha):
                self.reports.queued(slot, sha)
            with self.lock:
                building = self.building.get(slot)
            live_sha = (served(slot) or {}).get("sha")
            for stale in self.reports.unfinished(slot):
                if stale not in (sha, building, live_sha):
                    self.reports.cancelled(slot, stale, sha)
        self.report_ready()
        return started

    def note(self, slot, sha, now):
        with self.lock:
            if self.first_seen.get(slot, (None,))[0] != sha:
                self.first_seen[slot] = (sha, now)

    def refresh_previews(self, heads):
        pr_heads = {ref: sha for ref, sha in heads.items() if ref.startswith("refs/pull/")}
        has_token = GITHUB_TOKEN.exists()
        age = time.monotonic() - self.pulls_at
        # A push to any PR, or a previewed PR whose listed commit differs from
        # its ref, means the list is out of date. Anonymous reads stay rarer.
        changed = pr_heads != self.pulls_heads or (self.previews is not None and any(
            pr_heads.get(remote_ref(slot)) != sha for slot, sha in self.previews.items()
        ))
        interval = PULLS_REFRESH_SECONDS if has_token else PULLS_REFRESH_SECONDS_NO_TOKEN
        if age < interval and not (changed and (has_token or age >= 60)):
            return
        self.previews, self.redeploy = preview_pull_requests()
        self.pulls_heads = pr_heads
        self.pulls_at = time.monotonic()
        with self.lock:
            gone = [
                file.stem for file in STATE.glob("pr-*.json")
                if file.stem not in self.previews and file.stem not in self.building
            ]
        closed_refreshed = self.refresh_closed(force=bool(gone))
        # Also retry the routes after a failed gateway run, so a preview whose
        # DNS failed still gets its link and comment.
        if gone or closed_refreshed or not routes_ready:
            with ops_lock:
                for slot in gone:
                    try:
                        remove_preview(slot)
                    except (subprocess.SubprocessError, OSError, ValueError) as error:
                        log(f"{slot}: cleanup failed: {error}", error=True)
                publish_routes()
        for slot in self.reports.slots() - set(self.previews) - {"staging"}:
            with self.lock:
                if slot in self.building:
                    continue
            self.reports.removed(slot)

    def refresh_closed(self, force):
        """Read the recently closed PRs when a preview goes away (so its link
        turns into a redirect in the same pass) and every CLOSED_REFRESH_SECONDS
        (so old entries drop out and a merge staging never got stops waiting).
        True when the routes should be published again. A failure keeps the
        last file and is retried on the next PR list refresh. Without
        github.token it does nothing: anonymous reads (60 an hour) are kept
        for the PR list that previews need."""
        if not GITHUB_TOKEN.exists():
            if not self.closed_skip_logged:
                log("No github.token: closed PRs' links are not redirected", error=True)
                self.closed_skip_logged = True
            return False
        if not force and time.monotonic() - self.closed_at < CLOSED_REFRESH_SECONDS:
            return False
        try:
            save_closed_previews(closed_pull_requests(datetime.now(timezone.utc)))
        except (HTTPError, OSError, ValueError, KeyError, TypeError) as error:
            log(f"Could not read the closed PRs: {error}", error=True)
            self.closed_at = float("-inf")
            return False
        self.closed_at = time.monotonic()
        return True

    def take_redeploys(self):
        """A `csii-redeploy` label rebuilds the PR's commit now: past the wait
        after a failure, and even when it is live. The label comes off first,
        so one label is one rebuild."""
        for slot in sorted(self.redeploy):
            try:
                remove_label(slot.removeprefix("pr-"), REDEPLOY_LABEL)
            except (OSError, ValueError) as error:
                log(f"{slot}: could not remove {REDEPLOY_LABEL}: {error}", error=True)
                continue
            log(f"{slot}: {REDEPLOY_LABEL} label: rebuilding")
            with self.lock:
                self.failed.pop(slot, None)
                self.forced.add(slot)
        self.redeploy = set()

    def submit(self, slot, sha):
        """Start a build of `sha` if the slot needs one. Returns started, busy
        (waiting for the preview worker), or why it needs none."""
        now = time.monotonic()
        current = served(slot)
        # A container that stopped (a lost runtime, say) is rebuilt, not left down.
        # A build with other app.env values is rebuilt too: they are compiled in.
        live = bool(current) and current["sha"] == sha and current.get("env") == app_env()[1] \
            and container_alive(current["name"])
        held = bool(current) and current.get("held") == sha
        self.note(slot, sha, now)
        cancel = None
        with self.lock:
            forced = slot in self.forced
            building = self.building.get(slot)
            if building:
                # A newer commit cancels a preview's build, as on Vercel. Staging
                # finishes what it started: every merge is a release candidate.
                if building != sha and slot != "staging" and self.cancel.get(slot) != building:
                    self.cancel[slot] = cancel = building
                outcome = "building"
            elif (live or held) and not forced:
                outcome = "live"
            elif (failed := self.failed.get(slot)) and failed[0] == sha \
                    and now - failed[1] < RETRY_FAILED_SECONDS:
                outcome = "failed"
            elif slot != "staging" and sum(s != "staging" for s in self.building) >= PREVIEW_BUILDS \
                    or self.building and not self.memory_allows(slot):
                outcome = "busy"
            else:
                self.building[slot] = sha
                self.forced.discard(slot)
                outcome = "started"
        if cancel:
            log(f"{slot}: {sha[:12]} replaces {cancel[:12]}; cancelling its build")
            cancel_build(slot)
        if outcome == "started":
            pool = self.staging_pool if slot == "staging" else self.preview_pool
            pool.submit(self.build, slot, sha)
        return outcome

    def memory_allows(self, slot):
        """Whether one more build fits beside the ones running (called with the
        lock held, only when some are). MemAvailable must keep SHM_KEEP_FREE for
        others after BUILD_RESERVE for this build and what each running build
        may still take before its peak: one that just started has taken little
        yet. Staging is asked first in every poll, so it goes ahead of previews
        when memory frees up; with nothing else running, any build starts."""
        growth = sum(max(BUILD_RESERVE - build_memory(other), 0) for other in self.building)
        spare = memory_available() - SHM_KEEP_FREE - growth
        allowed = spare >= BUILD_RESERVE
        if allowed == self.memory_wait:
            self.memory_wait = not allowed
            log(f"{slot}: {'waiting for' if not allowed else 'enough'} memory to build beside "
                f"{len(self.building)} other build(s) ({spare / GIB:.0f} GiB spare)")
        return allowed

    def build(self, slot, sha):
        build_log.lines = deque(maxlen=LOG_TAIL_LINES * 4)
        live_sha = (served(slot) or {}).get("sha")
        ran = False
        try:
            fetched = fetch(remote_ref(slot), f"refs/csii/{slot}")
            if fetched != sha:
                # GitHub's API and refs disagree for a moment after a push; the
                # next poll asks again.
                log(f"{slot}: GitHub lists {sha[:12]} but the ref is at {fetched[:12]}; retrying")
                return
            ran = True
            self.reports.building(slot, sha, live_sha)
            deploy(slot, sha, cancelled=lambda: self.cancel.get(slot) == sha)
            with self.lock:
                self.failed.pop(slot, None)
                seen = self.first_seen.get(slot)
            if seen and seen[0] == sha:
                log(f"{slot}: {sha[:12]} live {time.monotonic() - seen[1]:.0f}s after it was first seen")
        except Exception as error:  # a worker must report every failure, then carry on
            with self.lock:
                cancelled = self.cancel.get(slot) == sha
                newer = self.first_seen.get(slot, (sha,))[0]
            if cancelled:
                log(f"{slot}: {sha[:12]} cancelled")
                self.reports.cancelled(slot, sha, newer)
                return
            log(f"{slot}: {sha[:12]} failed: {error!r}", error=True)
            with self.lock:
                self.failed[slot] = (sha, time.monotonic())
                self.any_failed = True
            self.reports.failed(slot, sha, build_log.lines, live_sha)
        finally:
            build_log.lines = None
            with self.lock:
                self.building.pop(slot, None)
                if self.cancel.get(slot) == sha:
                    del self.cancel[slot]
            if ran:
                self.wake.set()

    def report_ready(self):
        """Report each slot's live commit once its link works: a preview's
        route and DNS record must exist first, because a browser that opens
        the link earlier can cache "site not found" for up to 30 minutes."""
        for slot in ["staging", *(self.previews or {})]:
            current = served(slot)
            if not current or (slot != "staging" and not routes_ready):
                continue
            if self.reports.state(slot, current["sha"]) != "success":
                self.reports.ready(slot, current["sha"])

    def busy(self):
        with self.lock:
            return bool(self.building)

    def shutdown(self):
        # Builds in progress finish and go live; nothing new starts.
        self.staging_pool.shutdown(wait=True)
        self.preview_pool.shutdown(wait=True)
        self.report_ready()
        self.reports.drain()


def hold_deploy_lock(wait):
    """One sync process at a time, the service or a manual run."""
    handle = open(STATE / "deploy.lock", "a")
    try:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        if not wait:
            sys.exit("Another sync holds deploy.lock (stop the service first)")
        log("Waiting for the running sync to finish")
        fcntl.flock(handle, fcntl.LOCK_EX)
    return handle


def main():
    os.umask(0o077)
    watch = "--watch" in sys.argv
    lock = hold_deploy_lock(wait=watch)  # noqa: F841 (held until exit)
    if "--rollback" in sys.argv:
        rollback(sys.argv[sys.argv.index("--rollback") + 1])
        return
    if not SOURCE.exists():
        git("init", "--bare", "-q")
        git("remote", "add", "origin", REMOTE)
    tidy()

    syncer = Syncer(previews_enabled="--staging-only" not in sys.argv)
    stop = threading.Event()

    def on_signal(*_):
        stop.set()
        syncer.wake.set()

    signal.signal(signal.SIGTERM, on_signal)
    signal.signal(signal.SIGINT, on_signal)
    try:
        while not stop.is_set():
            try:
                started = syncer.step()
            except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
                log(f"Poll failed: {error}", error=True)
                started = 0
            if not watch and not started and not syncer.busy():
                break
            # A finished build wakes the loop, so the next one starts at once.
            syncer.wake.wait(POLL_SECONDS if watch else 5)
            syncer.wake.clear()
    finally:
        if stop.is_set():
            log("Stopping: waiting for running builds to finish")
        syncer.shutdown()
    if not watch and syncer.any_failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
