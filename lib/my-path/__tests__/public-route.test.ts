import assert from "node:assert/strict";

import { isPublicRoute } from "../../../utils/supabase/public-routes";

test("My Path stays public while account-only routes remain protected", () => {
  assert.equal(isPublicRoute("/plan"), true);
  assert.equal(isPublicRoute("/plan?entry=tech-beyond-software"), true);
  assert.equal(isPublicRoute("/experimental-graphic"), true);
  assert.equal(isPublicRoute("/experimental-wall"), true);
  assert.equal(isPublicRoute("/classrooms"), false);
});

test("ProjectSeed prompt page is reachable without an account", () => {
  // Students land here from LINE/Discord with no login. A redirect to /login
  // would silently kill the whole funnel.
  assert.equal(isPublicRoute("/projectseed/prompt"), true);
  assert.equal(isPublicRoute("/projectseed"), true);
});

test("Safeguarding policy is readable by parents without an account", () => {
  // Section 5 requires sending parents this policy before mentoring starts.
  // A login wall would make that acknowledgement meaningless.
  assert.equal(isPublicRoute("/projectseed/safeguarding"), true);
});

test("Parent payment surfaces stay public", () => {
  assert.equal(isPublicRoute("/pay/0123456789abcdef0123456789abcdef"), true);
  assert.equal(isPublicRoute("/api/trials/0123456789abcdef0123456789abcdef"), true);
  assert.equal(
    isPublicRoute("/api/trials/0123456789abcdef0123456789abcdef/slip"),
    true
  );
});

test("App Store support and legal pages stay public without login", () => {
  assert.equal(isPublicRoute("/support"), true);
  assert.equal(isPublicRoute("/contact"), true);
  // Password reset, for people who are signed out.
  assert.equal(isPublicRoute("/forgot-password"), true);
  assert.equal(isPublicRoute("/reset-password"), true);
  assert.equal(isPublicRoute("/api/auth/forgot-password"), true);
  assert.equal(isPublicRoute("/api/auth"), false);
  assert.equal(isPublicRoute("/privacy"), true);
  assert.equal(isPublicRoute("/terms"), true);
  assert.equal(isPublicRoute("/tos"), true);
  assert.equal(isPublicRoute("/cookies"), true);
  assert.equal(isPublicRoute("/slide/csii"), true);
  assert.equal(isPublicRoute("/worksheet"), true);
  assert.equal(isPublicRoute("/worksheet/portfolio-weight-test"), true);
});

test("Crawler files and portfolio guides are readable without login", () => {
  // Search engines and AI answer engines never sign in. Redirecting them to
  // /login hid the robots rules, the sitemap and the guides from them.
  assert.equal(isPublicRoute("/robots.txt"), true);
  assert.equal(isPublicRoute("/sitemap.xml"), true);
  assert.equal(isPublicRoute("/llms.txt"), true);
  assert.equal(isPublicRoute("/port"), true);
  assert.equal(isPublicRoute("/port/certificates-vs-projects"), true);
  assert.equal(isPublicRoute("/portal"), false);
});

test("Request for Winners is readable without an account", () => {
  // Contest winners and their parents land here from posts. A login wall
  // would stop them before they read anything.
  assert.equal(isPublicRoute("/request-for-winners"), true);
  assert.equal(isPublicRoute("/shift-high"), true);
});

test("The BAScii internship page is reachable without an account", () => {
  // Year 1 students open it from a shared link, signed out. A login wall would hide the listing.
  assert.equal(isPublicRoute("/internship"), true);
});

test("The tax invoice details page is reachable without an account", () => {
  // Suppliers open this link to copy our company details onto a tax invoice.
  // They have no account, so a login wall makes the link useless.
  assert.equal(isPublicRoute("/tax-invoice"), true);
  assert.equal(isPublicRoute("/tax-invoice/opengraph-image.png"), true);
  assert.equal(isPublicRoute("/tax-invoices"), false);
  assert.equal(isPublicRoute("/dashboard"), false);
});
