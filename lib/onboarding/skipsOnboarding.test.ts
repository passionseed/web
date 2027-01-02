import { skipsOnboarding } from "./skipsOnboarding";
import {
  DOT_SEGMENT_LOOKALIKES,
  ESCAPED_LOOKALIKES,
  GATED_DESTINATIONS,
  OPEN_DESTINATIONS,
  OPEN_DESTINATIONS_WITH_HASH,
} from "./skipsOnboarding.fixtures";

describe("skipsOnboarding", () => {
  it.each([...OPEN_DESTINATIONS, ...OPEN_DESTINATIONS_WITH_HASH])("opens %s before onboarding", (destination) => {
    expect(skipsOnboarding(destination)).toBe(true);
  });

  it.each(["/onboard", "/onboard?next=/me", "/login?next=/dashboard", "/auth/callback?code=x", "/api/maps", "/_next/data/x.json", "/r/cyber"])(
    "never gates the plumbing %s",
    (destination) => {
      expect(skipsOnboarding(destination)).toBe(true);
    }
  );

  it.each(["/", "/me", ...GATED_DESTINATIONS])("keeps %s behind onboarding", (destination) => {
    expect(skipsOnboarding(destination)).toBe(false);
  });

  it.each([...ESCAPED_LOOKALIKES, ...DOT_SEGMENT_LOOKALIKES])("is not fooled by %s", (destination) => {
    expect(skipsOnboarding(destination)).toBe(false);
  });
});
