#!/usr/bin/env python3
"""Keep the Cloudflare preview hostnames pointed at the current CSII containers.

Staging and every deployed `pr-<number>` slot get a hostname on the gateway.
When the DNS settings and token are installed, each deployed PR slot also gets
a proxied CNAME to the preview tunnel, and the record goes away with the slot.

A PR closed in the last 30 days (sync.py writes them to closed-previews.json)
keeps its hostname: a merged PR's link sends people to the same page on
staging once staging serves the merge, and a PR closed without merging shows
a short page that links to it. Those hostnames reach the tunnel through the
`*.passionseed.org` wildcard record, not a record of their own.
"""

import fcntl
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import re
import subprocess
import sys
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

STATE = Path.home() / "passionseed" / "web-deploy"
CONFIG = STATE / "cloudflare-gateway"
CONTAINER = "passionseed-csii-preview-gateway"
DOMAIN = "passionseed.org"
DNS_SETTINGS = STATE / "cloudflare-dns.json"
DNS_TOKEN = STATE / "cloudflare-dns.token"
PR_HOST = re.compile(rf"pr-[0-9]+\.{re.escape(DOMAIN)}")
CLOSED_PREVIEWS = STATE / "closed-previews.json"
CLOSED_KEEP_DAYS = 30  # the same as sync.py; this side only drops stale entries
SOURCE = STATE / "source.git"
STAGING_URL = f"https://staging.{DOMAIN}"
PULL_URL = "https://github.com/passionseed/web/pull/"
# A merge staging still lacks this long after the PR closed is not "building"
# any more: staging is rolled back or failing, so the page stops reloading.
STAGING_WAIT = timedelta(hours=1)
# Closed-PR answers must not be kept by Cloudflare or the browser: the page
# turns into a redirect once staging catches up, and a reopened PR gets its
# preview back on the same hostname.
NO_STORE = 'add_header Cache-Control "no-store" always;'


def hosts():
    slots = ["staging", *sorted(
        (file.stem for file in STATE.glob("pr-*.json") if re.fullmatch(r"pr-[0-9]+", file.stem)),
        key=lambda slot: int(slot.removeprefix("pr-")),
    )]
    return {f"{slot}.{DOMAIN}": slot for slot in slots}


def target(slot):
    state_file = STATE / f"{slot}.json"
    try:
        deployment = json.loads(state_file.read_text())
    except FileNotFoundError:
        return None
    name = deployment["name"]
    if not re.fullmatch(rf"passionseed-csii-{slot}-[a-f0-9]{{12}}(-r[0-9]+)?", name):
        raise ValueError(f"Unexpected container name for {slot}")
    address = subprocess.check_output(
        ["docker", "port", name, "3000/tcp"], text=True,
    ).strip()
    if not re.fullmatch(r"127\.0\.0\.1:[0-9]{1,5}", address):
        raise ValueError(f"Expected a loopback origin for {slot}")
    return address


def closed_previews(now=None):
    """host -> entry for PRs closed in the last CLOSED_KEEP_DAYS. Anything
    that is not a well-formed `pr-<number>` entry is ignored."""
    try:
        entries = json.loads(CLOSED_PREVIEWS.read_text())
    except (FileNotFoundError, ValueError):
        return {}
    if not isinstance(entries, dict):
        return {}
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=CLOSED_KEEP_DAYS)
    closed = {}
    for slot, entry in entries.items():
        if not re.fullmatch(r"pr-[0-9]+", slot) or not isinstance(entry, dict):
            continue
        try:
            closed_at = datetime.strptime(entry["closed_at"], "%Y-%m-%dT%H:%M:%SZ")
        except (KeyError, TypeError, ValueError):
            continue
        if closed_at.replace(tzinfo=timezone.utc) < cutoff:
            continue
        sha = entry.get("merge_sha")
        if not isinstance(entry.get("merged"), bool) or not isinstance(entry.get("base"), str):
            continue
        if entry["merged"] and not (isinstance(sha, str) and re.fullmatch(r"[0-9a-f]{40}", sha)):
            continue
        closed[f"{slot}.{DOMAIN}"] = entry
    return closed


def staging_commits():
    """The commit staging serves and those before it, newest first, enough to
    cover every merge in the last CLOSED_KEEP_DAYS. Empty when staging has no
    deployment or its commit is missing from source.git."""
    try:
        staging = json.loads((STATE / "staging.json").read_text())["sha"]
    except (FileNotFoundError, KeyError, ValueError):
        return set()
    result = subprocess.run(
        ["git", "--git-dir", str(SOURCE), "rev-list", "--max-count=5000", staging, "--"],
        capture_output=True, text=True, check=False,
    )
    return set(result.stdout.split()) if result.returncode == 0 else set()


def page(title, body, refresh=False):
    """A small HTML page for nginx's `return 200 '...'`. The text is fixed
    here and holds no quote, backslash or `$`, so nginx needs no escaping."""
    meta = '<meta http-equiv="refresh" content="20">' if refresh else ""
    html = (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f"{meta}<title>{title}</title></head>"
        '<body style="font: 18px/1.5 system-ui, sans-serif; max-width: 32rem; margin: 15vh auto; padding: 0 1.5rem">'
        f"<h1 style=\"font-size: 1.5rem\">{title}</h1>{body}</body></html>"
    )
    if set(html) & {"'", "\\", "$"}:
        raise ValueError("Page text would break the nginx string")
    return html


def closed_server(host, entry, on_staging, now):
    number = host.split(".", 1)[0].removeprefix("pr-")
    pull = f'<a href="{PULL_URL}{number}">PR {number}</a>'
    staging = f'<a href="{STAGING_URL}/">staging</a>'
    closed_at = datetime.strptime(entry["closed_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    if not entry["merged"]:
        answer = page("This preview was closed",
                      f"<p>{pull} was closed without merging, so its preview is gone.</p>")
    elif entry["base"] != "main":
        # A merge into a project branch reaches staging only with that
        # branch's own merge, under another commit.
        answer = page("This preview was merged",
                      f"<p>{pull} was merged into another branch, not main, so staging "
                      "does not have a page for it yet.</p>")
    elif entry["merge_sha"] in on_staging:
        # Path and query go along; staging is a different host, so no loop.
        answer = f"return 302 {STAGING_URL}$request_uri;"
    elif now - closed_at < STAGING_WAIT:
        answer = page("Merged, staging is updating",
                      f"<p>{pull} was merged. Staging is still building it, usually for about "
                      "two minutes. This page opens the same address on staging once it is ready.</p>",
                      refresh=True)
    else:
        answer = page("Merged, not on staging yet",
                      f"<p>{pull} was merged, but {staging} does not serve it yet. Staging may "
                      "be rolled back, or its build may be failing.</p>")
    if not answer.startswith("return "):
        answer = f"return 200 '{answer}';"
    return f"""
server {{
    listen 127.0.0.1:18447;
    server_name {host};
    default_type "text/html; charset=utf-8";
    {NO_STORE}
    location / {{
        {answer}
    }}
}}
"""


def routing_config():
    servers = [
        # Closed PRs add a few hundred hostnames; nginx's default hash for
        # server names is too small for them and refuses to load.
        "server_names_hash_max_size 4096;",
        "server_names_hash_bucket_size 128;",
        "server { listen 127.0.0.1:18447 default_server; return 404; }",
    ]
    routed = set()
    for host, slot in hosts().items():
        address = target(slot)
        if address:
            routed.add(host)
            servers.append(f"""
server {{
    listen 127.0.0.1:18447;
    server_name {host};
    location / {{
        proxy_pass http://{address};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_buffering off;
        # Next.js sends a Link header preloading every font and the hero
        # image, with its query string URL-encoded (Thai text triples in
        # size). nginx's default 4 KB header buffer answered 502 for those
        # pages (PR 725's certificate demo); Vercel takes headers this size.
        proxy_buffer_size 64k;
        proxy_buffers 4 64k;
        proxy_busy_buffers_size 128k;
        # Staging and previews copy production's pages: search engines must
        # never index them, even if Cloudflare Access is turned off.
        proxy_hide_header X-Robots-Tag;
        add_header X-Robots-Tag "noindex, nofollow" always;
    }}
}}
""")
    # A deployed preview wins: a reopened PR serves its preview again.
    # Closed PRs are extras: no problem with them may stop the routes above.
    try:
        now = datetime.now(timezone.utc)
        closed = {host: entry for host, entry in closed_previews(now).items() if host not in routed}
        on_staging = staging_commits() if closed else set()
        servers += [closed_server(host, entry, on_staging, now) for host, entry in sorted(closed.items())]
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Skipping closed PR routes: {error}", file=sys.stderr)
    return "\n".join(servers) + "\n"


def dns_api(settings, token, method="GET", path="", payload=None, **params):
    query = f"?{urlencode(params)}" if params else ""
    request = Request(
        f"https://api.cloudflare.com/client/v4/zones/{settings['zone_id']}/dns_records{path}{query}",
        data=json.dumps(payload).encode() if payload is not None else None, method=method,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=20) as response:
            return json.load(response)["result"]
    except HTTPError as error:
        raise RuntimeError(f"Cloudflare DNS {method} {path or '/'} failed with HTTP {error.code}")


def sync_dns():
    """Make the PR hostnames in DNS match the deployed PR slots."""
    if not DNS_SETTINGS.exists() or not DNS_TOKEN.exists():
        print("Cloudflare DNS settings are not installed; skipping DNS.", file=sys.stderr)
        return
    settings = json.loads(DNS_SETTINGS.read_text())
    token = DNS_TOKEN.read_text().strip()
    target = settings["target"]
    wanted = {host for host in hosts() if PR_HOST.fullmatch(host)}
    existing = {}
    for record in dns_api(settings, token, type="CNAME", per_page=100, **{"name.startswith": "pr-"}):
        # Touch only the records this script creates: PR hosts on our tunnel.
        if PR_HOST.fullmatch(record["name"]) and record["content"] == target:
            existing[record["name"]] = record["id"]
    for host in sorted(wanted - existing.keys()):
        dns_api(settings, token, "POST", payload={
            "type": "CNAME", "name": host, "content": target, "proxied": True,
            "comment": "CSII PR preview, managed by cloudflare-gateway.py",
        })
        print(f"Added DNS record for {host}", flush=True)
    for host in sorted(existing.keys() - wanted):
        dns_api(settings, token, "DELETE", f"/{existing[host]}")
        print(f"Removed DNS record for {host}", flush=True)


def sync_routes():
    CONFIG.mkdir(exist_ok=True)
    routes = CONFIG / "routes.conf"
    current = routes.read_text() if routes.exists() else None
    updated = routing_config()
    if current == updated:
        return
    pending = CONFIG / "routes.new"
    pending.write_text(updated)
    pending.replace(routes)
    running = subprocess.check_output(
        ["docker", "ps", "--filter", f"name=^{CONTAINER}$", "--format", "{{.Names}}"],
        text=True,
    ).strip()
    if running:
        command = ["docker", "exec", CONTAINER, "nginx", "-c", "/preview/nginx.conf"]
        try:
            subprocess.run([*command, "-t"], check=True)
            subprocess.run([*command, "-s", "reload"], check=True)
        except subprocess.CalledProcessError:
            if current is None:
                routes.unlink()
            else:
                pending.write_text(current)
                pending.replace(routes)
            raise


def main():
    # sync.py and the staging path unit can start this at the same moment;
    # one run at a time, so routes.new and DNS changes never interleave.
    with open(STATE / "gateway.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        # Routes first: a DNS problem must not leave a deployed preview unrouted.
        sync_routes()
        sync_dns()


if __name__ == "__main__":
    main()
