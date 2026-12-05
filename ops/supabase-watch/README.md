# Supabase watch

Tells staff within about two minutes when the production Supabase API breaks.

On 2026-12-05 (06:15 UTC, during a live Elemental workshop) the database
overloaded: the API froze and rejected logins for about 20 minutes, and nobody
was told. This watcher runs on CSII from a systemd user timer every minute:

1. One cheap `GET` to the REST API with the anon key
   (`/rest/v1/learning_maps?select=id&limit=1`, a real database round trip) and
   one to `/auth/v1/health` (what logins need).
2. A run fails when either gets no answer, a 5xx, or takes longer than 3 s.
   A 4xx still counts as answering.
3. Three failed runs in a row post once to a staff Discord channel. The first
   passing run after that posts once that the API is back. Nothing repeats in
   between. An alert the webhook did not accept is tried again next minute.

Alerts and the journal carry status codes and latencies only, never keys or data.

## Environment

In `~/.config/passionseed/supabase-watch.env` on CSII (`chmod 600`, never in the repo):

| Variable | Value |
|---|---|
| `SUPABASE_URL` | the production project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_ANON_KEY` | the production anon (public) key |
| `SUPABASE_WATCH_DISCORD_WEBHOOK` | a post-only Discord webhook URL for the staff channel |
| `SUPABASE_WATCH_REST_PATH` | optional: another cheap REST path to probe |

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` also work. The
script exits with an error naming any missing variable. State (the failure
count) lives in `~/.local/state/passionseed/supabase-watch.json`.

## Install or update (on CSII)

From a checkout of `main`:

```bash
mkdir -p ~/passionseed/ops ~/.config/passionseed ~/.config/systemd/user
install -m 755 ops/supabase-watch/watch.py ~/passionseed/ops/supabase-watch.py
install -m 644 ops/supabase-watch/passionseed-supabase-watch.{service,timer} ~/.config/systemd/user/
# create ~/.config/passionseed/supabase-watch.env (see above), then:
chmod 600 ~/.config/passionseed/supabase-watch.env
systemctl --user daemon-reload
systemctl --user start passionseed-supabase-watch.service   # one check now; read its line below
systemctl --user enable --now passionseed-supabase-watch.timer
loginctl enable-linger "$USER"   # keep user timers running without a login session
```

Watch it:

```bash
systemctl --user list-timers passionseed-supabase-watch.timer
journalctl --user -u passionseed-supabase-watch.service -f   # "ok ..." or "FAIL#n ..." each minute
```

To test the alert path once, point `SUPABASE_URL` at an address that does not
answer for three minutes, then put it back: one alert, then one recovery.

## Tests

```bash
python3 -m unittest discover -s ops/supabase-watch
```
