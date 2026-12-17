#!/usr/bin/env python3
"""Tells staff within about two minutes when the production Supabase API breaks.

Runs once a minute on CSII from a systemd user timer (see README.md). Each run:

1. Asks the Supabase REST API (PostgREST, which needs the database) and the
   auth API (which logins need) one cheap question each, with the anon key.
2. Counts the run as failed when either does not answer, answers 5xx, or takes
   longer than SLOW_SECONDS.
3. After ALERT_AFTER failed runs in a row it posts once to a staff Discord
   channel; when a run passes again it posts once more that the API is back.
   Nothing repeats in between.

Added after 2026-12-05, when the database API froze and rejected logins for
about 20 minutes during a live workshop and nobody was told.

Configuration comes from the environment only (README.md lists it). Alerts
carry status codes, latencies and hostnames, never keys or data.
"""

import json
import os
import pathlib
import socket
import sys
import time
import urllib.error
import urllib.request

ALERT_AFTER = 3
SLOW_SECONDS = 3.0
TIMEOUT_SECONDS = 10
USER_AGENT = "PassionSeedSupabaseWatch/1"
# A table students and the public can read: one row by primary key is a real
# database round trip that costs almost nothing. Override with SUPABASE_WATCH_REST_PATH.
DEFAULT_REST_PATH = "/rest/v1/learning_maps?select=id&limit=1"
AUTH_PATH = "/auth/v1/health"


# --- the alert state machine (pure, unit-tested in test_watch.py) -------------


def step(state: dict, ok: bool, detail: str, alert_after: int = ALERT_AFTER):
    """Returns (new state, message to post or None) after one check.

    state: {"fails": int, "alerted": bool, "since": float | None}.
    Posts once when `alert_after` checks in a row have failed, and once when a
    check passes after that alert. A message that could not be posted is
    retried on the next run, because `posted()` is what marks it sent.
    """
    fails = int(state.get("fails", 0))
    alerted = bool(state.get("alerted", False))
    since = state.get("since")
    if ok:
        new = {"fails": 0, "alerted": alerted, "since": None}
        if alerted:
            return new, ("up", f"✅ Supabase API ตอบปกติแล้ว\nThe production Supabase API is answering again ({detail}).")
        return new, None
    new = {"fails": fails + 1, "alerted": alerted, "since": since or time.time()}
    if not alerted and new["fails"] >= alert_after:
        return new, (
            "down",
            f"🚨 Supabase API ล่ม/ช้า {new['fails']} ครั้งติด: ล็อกอินและแอปอาจใช้ไม่ได้\n"
            f"The production Supabase API failed {new['fails']} checks in a row: {detail}.\n"
            f"Check the Supabase dashboard (database health, pg_stat_statements). Watcher: {socket.gethostname()}",
        )
    return new, None


def posted(state: dict, kind: str) -> dict:
    """The state after a message of `kind` ('down' or 'up') was delivered."""
    return {**state, "alerted": kind == "down"}


# --- I/O ----------------------------------------------------------------------


def config() -> dict:
    url = os.environ.get("SUPABASE_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
    key = os.environ.get("SUPABASE_ANON_KEY") or os.environ.get("NEXT_PUBLIC_SUPABASE_ANON_KEY")
    hook = os.environ.get("SUPABASE_WATCH_DISCORD_WEBHOOK")
    missing = [
        name
        for name, value in (("SUPABASE_URL", url), ("SUPABASE_ANON_KEY", key), ("SUPABASE_WATCH_DISCORD_WEBHOOK", hook))
        if not value
    ]
    if missing:
        sys.exit(f"supabase-watch: missing env {', '.join(missing)} (see ops/supabase-watch/README.md)")
    state_dir = pathlib.Path(os.environ.get("STATE_DIRECTORY") or pathlib.Path.home() / ".local/state/passionseed")
    return {
        "url": url.rstrip("/"),
        "key": key,
        "hook": hook,
        "rest_path": os.environ.get("SUPABASE_WATCH_REST_PATH", DEFAULT_REST_PATH),
        "state": state_dir / "supabase-watch.json",
    }


def probe(base: str, path: str, key: str):
    """(ok, short detail) for one GET: answered below 500 within SLOW_SECONDS."""
    request = urllib.request.Request(
        base + path, headers={"apikey": key, "Authorization": "Bearer " + key, "User-Agent": USER_AGENT}
    )
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            response.read(4096)
            status = response.status
    except urllib.error.HTTPError as error:
        status = error.code
    except Exception as error:  # timeout, DNS, connection refused
        return False, f"{path.split('?')[0]} no answer ({type(error).__name__}, {time.monotonic() - started:.1f}s)"
    took = time.monotonic() - started
    ok = status < 500 and took <= SLOW_SECONDS
    return ok, f"{path.split('?')[0]} HTTP {status} {took:.1f}s"


def post(hook: str, text: str) -> bool:
    request = urllib.request.Request(
        hook,
        method="POST",
        data=json.dumps({"content": text, "allowed_mentions": {"parse": []}}).encode(),
        headers={"Content-Type": "application/json", "User-Agent": USER_AGENT},
    )
    try:
        urllib.request.urlopen(request, timeout=20).read()
        return True
    except Exception as error:
        print(f"alert not posted ({type(error).__name__})", file=sys.stderr, flush=True)
        return False


def main() -> None:
    cfg = config()
    try:
        state = json.loads(cfg["state"].read_text())
    except (OSError, ValueError):
        state = {}
    results = [probe(cfg["url"], cfg["rest_path"], cfg["key"]), probe(cfg["url"], AUTH_PATH, cfg["key"])]
    ok = all(r[0] for r in results)
    detail = "; ".join(r[1] for r in results)
    state, message = step(state, ok, detail)
    if message and post(cfg["hook"], message[1]):
        state = posted(state, message[0])
    cfg["state"].parent.mkdir(parents=True, exist_ok=True)
    cfg["state"].write_text(json.dumps(state))
    print(("ok " if ok else f"FAIL#{state['fails']} ") + detail, flush=True)


if __name__ == "__main__":
    main()
