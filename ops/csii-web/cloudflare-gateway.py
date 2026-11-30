#!/usr/bin/env python3
"""Keep the pilot Cloudflare hostnames pointed at the current CSII containers."""

import json
from pathlib import Path
import re
import subprocess

STATE = Path.home() / "passionseed" / "web-deploy"
CONFIG = STATE / "cloudflare-gateway"
CONTAINER = "passionseed-csii-preview-gateway"
HOSTS = {
    "staging.passionseed.org": "staging",
    "pr-462.passionseed.org": "pr-462",
}


def target(slot):
    state_file = STATE / f"{slot}.json"
    try:
        deployment = json.loads(state_file.read_text())
    except FileNotFoundError:
        return None
    name = deployment["name"]
    if not re.fullmatch(rf"passionseed-csii-{slot}-[a-f0-9]{{12}}", name):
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
    for host, slot in HOSTS.items():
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
    }}
}}
""")
    return "\n".join(servers) + "\n"


def main():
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


if __name__ == "__main__":
    main()
