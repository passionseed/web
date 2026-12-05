"""Alert state machine tests: python3 -m unittest discover -s ops/supabase-watch"""

import unittest

from watch import step, posted


def run(checks, deliver=True):
    """Feeds (ok) values through step(); returns the kinds posted, in order."""
    state, sent = {}, []
    for ok in checks:
        state, message = step(state, ok, "detail")
        if message and deliver:
            state = posted(state, message[0])
            sent.append(message[0])
    return state, sent


class AlertStateMachine(unittest.TestCase):
    def test_two_failures_are_quiet(self):
        self.assertEqual(run([False, False])[1], [])

    def test_third_failure_in_a_row_alerts_once(self):
        state, sent = run([False] * 10)
        self.assertEqual(sent, ["down"])
        self.assertEqual(state["fails"], 10)

    def test_a_pass_resets_the_count(self):
        self.assertEqual(run([False, False, True, False, False])[1], [])

    def test_recovery_posts_once(self):
        state, sent = run([False] * 3 + [True] * 5)
        self.assertEqual(sent, ["down", "up"])
        self.assertEqual(state, {"fails": 0, "alerted": False, "since": None})

    def test_no_recovery_message_without_an_alert(self):
        self.assertEqual(run([False, True, True])[1], [])

    def test_second_outage_alerts_again(self):
        self.assertEqual(run([False] * 3 + [True] + [False] * 3)[1], ["down", "up", "down"])

    def test_undelivered_alert_is_retried_next_run(self):
        state, message = {}, None
        for _ in range(3):
            state, message = step(state, False, "x")
        self.assertEqual(message[0], "down")
        # Webhook failed: state not marked; the next failing run tries again.
        state, message = step(state, False, "x")
        self.assertEqual(message[0], "down")
        state = posted(state, "down")
        self.assertIsNone(step(state, False, "x")[1])

    def test_message_carries_detail(self):
        state = {"fails": 2, "alerted": False}
        _, message = step(state, False, "/rest/v1/learning_maps HTTP 504 9.8s")
        self.assertIn("HTTP 504 9.8s", message[1])
        self.assertIn("3 checks in a row", message[1])


if __name__ == "__main__":
    unittest.main()
