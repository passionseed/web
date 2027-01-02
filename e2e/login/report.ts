import type { Reporter, TestCase, TestResult } from "playwright/types/testReporter";

// Playwright's list reporter includes expected failures in its passed total.
export default class LoginTotals implements Reporter {
  private projects = new Map<string, { passed: number; known: number; skipped: number; unexpected: number }>();

  onTestEnd(test: TestCase, result: TestResult) {
    const project = test.parent.project()!.name;
    const counts = this.projects.get(project) ?? { passed: 0, known: 0, skipped: 0, unexpected: 0 };
    if (result.status === "skipped") counts.skipped++;
    else if (result.status !== test.expectedStatus) counts.unexpected++;
    else if (result.status === "failed") counts.known++;
    else counts.passed++;
    this.projects.set(project, counts);
  }

  onEnd() {
    for (const [name, count] of this.projects) {
      console.log(
        name,
        count.passed,
        "passed,",
        count.known,
        "expected failures,",
        count.skipped,
        "skipped,",
        count.unexpected,
        "unexpected"
      );
    }
  }
}
