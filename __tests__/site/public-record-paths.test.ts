import { usesSiteChrome } from "@/lib/site/public-routes";

test.each([
  "/radar/skills/negotiation",
  "/radar/territory/business",
  "/faculty-radar/cs/10010123213501A",
  "/port/portfolio-plan",
  "/plan/some-token",
  "/plan/some-token/",
  "/radar/skills?x=1",
])("%s wears the site header", (path) => expect(usesSiteChrome(path)).toBe(true));

test.each([
  "/radar/cybersecurity",
  "/radar/cybersecurity/mythos",
  "/radar/skills/a/b",
  "/faculty-radar/medicine",
  "/portfolio",
  "/planner",
  "/hackathon/dashboard",
])("%s keeps its own header", (path) => expect(usesSiteChrome(path)).toBe(false));
