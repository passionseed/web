/** @jest-environment node */

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { AI_HOURLY_LIMITS, allowAiCall } from "../usage-limit";

jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: jest.fn() }));

describe("allowAiCall", () => {
  it("counts per user and feature with that feature's hourly cap", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true, remaining: 5, resetAt: new Date() });
    await expect(allowAiCall("user-1", "onboarding-chat")).resolves.toBe(true);
    expect(checkRateLimit).toHaveBeenCalledWith(
      "ai:onboarding-chat:user-1",
      AI_HOURLY_LIMITS["onboarding-chat"],
    );
  });

  it("refuses once the cap is reached", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: false, remaining: 0, resetAt: new Date() });
    await expect(allowAiCall("user-1", "direction-finder")).resolves.toBe(false);
  });

  it("lets the call through when the counter store errors", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    jest.mocked(checkRateLimit).mockRejectedValue(new Error("db down"));
    await expect(allowAiCall("user-1", "pathlab-chat")).resolves.toBe(true);
    error.mockRestore();
  });

  it("keeps every cap above a normal hour of use", () => {
    for (const cap of Object.values(AI_HOURLY_LIMITS)) expect(cap).toBeGreaterThanOrEqual(20);
  });
});
