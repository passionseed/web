#!/usr/bin/env python3
"""Keep the Cloudflare preview hostnames pointed at the current CSII containers.

Staging and every deployed `pr-<number>` slot get a hostname on the gateway.
When the DNS settings and token are installed, each deployed PR slot also gets
a proxied CNAME to the preview tunnel, and the record goes away with the slot.
"""

import fcntl
import json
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


def routing_config():
    servers = [
        "server { listen 127.0.0.1:18447 default_server; return 404; }",
    ]
    for host, slot in hosts().items():
        address = target(slot)
        if address:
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
