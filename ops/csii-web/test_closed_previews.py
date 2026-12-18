"""Tests for closed-PR links: sync.py writes closed-previews.json, and
cloudflare-gateway.py turns it into nginx routes.

Run from the repository root: python3 -m unittest discover -s ops/csii-web
"""

from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock

HERE = Path(__file__).resolve().parent
NOW = datetime(2026, 12, 18, 12, 0, tzinfo=timezone.utc)
MERGE = "a" * 40
OTHER = "b" * 40


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, HERE / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


gateway = load("cloudflare_gateway", "cloudflare-gateway.py")
sync = load("csii_sync", "sync.py")


def pull(number, closed, updated=None, merged=True, repo="passionseed/web"):
    return {
        "base": {"ref": "main"},
        "number": number,
        "updated_at": updated or closed,
        "closed_at": closed,
        "merged_at": closed if merged else None,
        "merge_commit_sha": MERGE if merged else OTHER,
        "head": {"repo": {"full_name": repo} if repo else None},
    }


class StateDir(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.state = Path(self.dir.name)
        for module, names in ((gateway, ("STATE", "CLOSED_PREVIEWS")), (sync, ("STATE", "CLOSED_PREVIEWS"))):
            for name in names:
                value = self.state if name == "STATE" else self.state / "closed-previews.json"
                patcher = mock.patch.object(module, name, value)
                patcher.start()
                self.addCleanup(patcher.stop)

    def tearDown(self):
        self.dir.cleanup()

    def write_closed(self, entries):
        (self.state / "closed-previews.json").write_text(json.dumps(entries))


class ClosedPullRequests(StateDir):
    def test_lists_recent_closed_prs_and_stops_at_the_cutoff(self):
        pages = {
            "first": ([
                pull(766, "2026-12-18T05:23:31Z"),
                pull(765, "2026-12-17T10:00:00Z", merged=False),
                pull(764, "2026-12-16T10:00:00Z", repo="someone/fork"),
                pull(763, "2026-12-15T10:00:00Z", repo=None),
            ], '<https://api.github.com/next>; rel="next"'),
            "https://api.github.com/next": ([
                # Commented on today, but closed 40 days ago: too old.
                pull(700, "2026-11-08T10:00:00Z", updated="2026-12-01T00:00:00Z"),
                # Updated before the cutoff: the listing stops here.
                pull(600, "2026-11-01T10:00:00Z"),
                pull(599, "2026-12-10T10:00:00Z"),
            ], '<https://api.github.com/never>; rel="next"'),
        }
        calls = []

        def github(method, url):
            calls.append(url)
            return pages["first" if "state=closed" in url else url]

        with mock.patch.object(sync, "github", github):
            closed = sync.closed_pull_requests(NOW)
        self.assertEqual(closed, {
            "pr-766": {"base": "main", "closed_at": "2026-12-18T05:23:31Z", "merged": True, "merge_sha": MERGE},
            "pr-765": {"base": "main", "closed_at": "2026-12-17T10:00:00Z", "merged": False, "merge_sha": None},
        })
        self.assertEqual(len(calls), 2)
        self.assertIn("sort=updated&direction=desc", calls[0])

    def test_saving_reports_whether_the_file_changed(self):
        entries = {"pr-766": {"base": "main", "closed_at": "2026-12-18T05:23:31Z", "merged": True, "merge_sha": MERGE}}
        self.assertTrue(sync.save_closed_previews(entries))
        self.assertFalse(sync.save_closed_previews(entries))
        self.assertEqual(json.loads((self.state / "closed-previews.json").read_text()), entries)
        self.assertFalse((self.state / "closed-previews.tmp").exists())
        self.assertTrue(sync.save_closed_previews({}))


class ClosedPreviews(StateDir):
    def test_keeps_only_recent_well_formed_entries(self):
        self.write_closed({
            "pr-766": {"base": "main", "closed_at": "2026-12-18T05:23:31Z", "merged": True, "merge_sha": MERGE},
            "pr-765": {"base": "main", "closed_at": "2026-12-17T10:00:00Z", "merged": False, "merge_sha": None},
            "pr-700": {"base": "main", "closed_at": "2026-11-08T10:00:00Z", "merged": False, "merge_sha": None},
            "pr-701": {"base": "main", "closed_at": "2026-12-17T10:00:00Z", "merged": True, "merge_sha": "nope"},
            "pr-704": {"base": "main", "closed_at": "2026-12-17T10:00:00Z", "merged": "true"},
            "pr-705": {"closed_at": "2026-12-17T10:00:00Z", "merged": False},
            "pr-702": {"closed_at": "yesterday", "merged": False},
            "staging": {"closed_at": "2026-12-17T10:00:00Z", "merged": False},
            "pr-1; return 200": {"closed_at": "2026-12-17T10:00:00Z", "merged": False},
            "pr-703": "not an object",
        })
        self.assertEqual(sorted(gateway.closed_previews(NOW)), [
            "pr-765.passionseed.org", "pr-766.passionseed.org",
        ])

    def test_no_file_means_no_closed_previews(self):
        self.assertEqual(gateway.closed_previews(NOW), {})

    def test_a_broken_file_means_no_closed_previews(self):
        for text in ('{"pr-766": {"clo', "[]", "null", '"text"'):
            (self.state / "closed-previews.json").write_text(text)
            self.assertEqual(gateway.closed_previews(NOW), {}, text)


class FixedNow(datetime):
    @classmethod
    def now(cls, tz=None):
        return NOW


class Routes(StateDir):
    def config(self, closed, on_staging=(), deployed=()):
        self.write_closed(closed)
        with mock.patch.object(gateway, "closed_previews", lambda now: {
            f"{slot}.passionseed.org": entry for slot, entry in closed.items()
        }), mock.patch.object(gateway, "hosts", lambda: {
            f"{slot}.passionseed.org": slot for slot in ("staging", *deployed)
        }), mock.patch.object(gateway, "target", lambda slot: "127.0.0.1:20766"), \
                mock.patch.object(gateway, "staging_commits", lambda: set(on_staging)), \
                mock.patch.object(gateway, "datetime", FixedNow):
            return gateway.routing_config()

    def server(self, config, host):
        start = config.index(f"server_name {host};")
        return config[start:config.index("\n}\n", start)]

    def test_merged_pr_on_staging_redirects_with_path_and_query(self):
        config = self.config({"pr-766": {"base": "main", "closed_at": "2026-12-18T05:23:31Z", "merged": True, "merge_sha": MERGE}},
                             on_staging={MERGE, OTHER})
        server = self.server(config, "pr-766.passionseed.org")
        self.assertIn("return 302 https://staging.passionseed.org$request_uri;", server)
        self.assertIn('add_header Cache-Control "no-store" always;', server)

    def test_merged_pr_not_yet_on_staging_waits_and_reloads(self):
        config = self.config({"pr-766": {"base": "main", "closed_at": "2026-12-18T11:59:00Z", "merged": True, "merge_sha": MERGE}},
                             on_staging={OTHER})
        server = self.server(config, "pr-766.passionseed.org")
        self.assertNotIn("return 302", server)
        self.assertIn("Staging is still building it", server)
        self.assertIn('http-equiv="refresh"', server)
        self.assertIn('add_header Cache-Control "no-store" always;', server)

    def test_merged_pr_staging_never_got_stops_reloading(self):
        config = self.config({"pr-760": {"base": "main", "closed_at": "2026-12-18T10:00:00Z",
                                         "merged": True, "merge_sha": MERGE}}, on_staging={OTHER})
        server = self.server(config, "pr-760.passionseed.org")
        self.assertNotIn("return 302", server)
        self.assertNotIn('http-equiv="refresh"', server)
        self.assertIn("does not serve it yet", server)
        self.assertIn('href="https://github.com/passionseed/web/pull/760"', server)

    def test_pr_merged_into_another_branch_does_not_wait_for_staging(self):
        config = self.config({"pr-750": {"base": "proj/island", "closed_at": "2026-12-18T11:59:00Z",
                                         "merged": True, "merge_sha": MERGE}}, on_staging={MERGE})
        server = self.server(config, "pr-750.passionseed.org")
        self.assertNotIn("return 302", server)
        self.assertNotIn('http-equiv="refresh"', server)
        self.assertIn("merged into another branch", server)

    def test_a_closed_pr_problem_never_stops_the_other_routes(self):
        def broken():
            raise ValueError("bad")
        with mock.patch.object(gateway, "closed_previews", lambda now: {
            "pr-766.passionseed.org": {"base": "main", "closed_at": "2026-12-18T05:23:31Z",
                                       "merged": True, "merge_sha": MERGE}}), \
                mock.patch.object(gateway, "hosts", lambda: {"staging.passionseed.org": "staging"}), \
                mock.patch.object(gateway, "target", lambda slot: "127.0.0.1:8447"), \
                mock.patch.object(gateway, "staging_commits", broken):
            config = gateway.routing_config()
        self.assertIn("proxy_pass http://127.0.0.1:8447;", config)
        self.assertNotIn("pr-766", config)

    def test_closed_pr_links_to_the_pr(self):
        config = self.config({"pr-765": {"base": "main", "closed_at": "2026-12-17T10:00:00Z", "merged": False, "merge_sha": None}})
        server = self.server(config, "pr-765.passionseed.org")
        self.assertNotIn("return 302", server)
        self.assertIn("return 200 '", server)
        self.assertIn('href="https://github.com/passionseed/web/pull/765"', server)
        self.assertIn("closed without merging", server)

    def test_a_deployed_preview_wins_over_a_closed_entry(self):
        config = self.config({"pr-766": {"base": "main", "closed_at": "2026-12-18T05:23:31Z", "merged": True, "merge_sha": MERGE}},
                             on_staging={MERGE}, deployed=("pr-766",))
        server = self.server(config, "pr-766.passionseed.org")
        self.assertIn("proxy_pass http://127.0.0.1:20766;", server)
        self.assertEqual(config.count("server_name pr-766.passionseed.org;"), 1)

    def test_staging_is_never_redirected(self):
        config = self.config({"pr-766": {"base": "main", "closed_at": "2026-12-18T05:23:31Z", "merged": True, "merge_sha": MERGE}},
                             on_staging={MERGE})
        self.assertIn("proxy_pass", self.server(config, "staging.passionseed.org"))
        self.assertNotIn("return 302", self.server(config, "staging.passionseed.org"))

    def test_unknown_hosts_still_get_404_and_names_hash_fits(self):
        config = self.config({})
        self.assertIn("default_server; return 404;", config)
        self.assertIn("server_names_hash_max_size 4096;", config)

    def test_page_text_cannot_break_the_nginx_string(self):
        for text in ("it's", "$host", "back\\slash"):
            with self.assertRaises(ValueError):
                gateway.page("Title", text)


class RefreshClosed(StateDir):
    def syncer(self):
        syncer = sync.Syncer.__new__(sync.Syncer)
        syncer.closed_at = float("-inf")
        syncer.closed_skip_logged = False
        return syncer

    def test_a_failure_is_retried_on_the_next_refresh(self):
        (self.state / "github.token").write_text("t")
        syncer = self.syncer()
        with mock.patch.object(sync, "GITHUB_TOKEN", self.state / "github.token"), \
                mock.patch.object(sync, "log"):
            with mock.patch.object(sync, "closed_pull_requests", lambda now: {}):
                self.assertTrue(syncer.refresh_closed(force=False))
                self.assertFalse(syncer.refresh_closed(force=False))  # within 10 minutes
            with mock.patch.object(sync, "closed_pull_requests", mock.Mock(side_effect=OSError("down"))):
                self.assertFalse(syncer.refresh_closed(force=True))
            with mock.patch.object(sync, "closed_pull_requests", lambda now: {}):
                self.assertTrue(syncer.refresh_closed(force=False))

    def test_without_a_token_the_closed_list_is_not_read(self):
        syncer = self.syncer()
        reader = mock.Mock()
        with mock.patch.object(sync, "GITHUB_TOKEN", self.state / "missing.token"), \
                mock.patch.object(sync, "closed_pull_requests", reader), mock.patch.object(sync, "log"):
            self.assertFalse(syncer.refresh_closed(force=True))
        reader.assert_not_called()


class StagingCommits(StateDir):
    def test_lists_staging_history_from_source_git(self):
        source = self.state / "source.git"
        subprocess.run(["git", "init", "--quiet", "--bare", str(source)], check=True)
        env = {"GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.com",
               "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.com"}
        tree = subprocess.run(["git", "--git-dir", str(source), "mktree"], input="",
                              capture_output=True, text=True, check=True).stdout.strip()

        def commit(*parents):
            args = [arg for parent in parents for arg in ("-p", parent)]
            return subprocess.run(["git", "--git-dir", str(source), "commit-tree", tree, *args, "-m", "c"],
                                  capture_output=True, text=True, check=True, env=env).stdout.strip()

        first = commit()
        second = commit(first)
        (self.state / "staging.json").write_text(json.dumps({"sha": first}))
        with mock.patch.object(gateway, "SOURCE", source):
            self.assertEqual(gateway.staging_commits(), {first})
            (self.state / "staging.json").write_text(json.dumps({"sha": second}))
            self.assertEqual(gateway.staging_commits(), {first, second})
            (self.state / "staging.json").write_text(json.dumps({"sha": "c" * 40}))
            self.assertEqual(gateway.staging_commits(), set())
            (self.state / "staging.json").unlink()
            self.assertEqual(gateway.staging_commits(), set())


if __name__ == "__main__":
    unittest.main()
