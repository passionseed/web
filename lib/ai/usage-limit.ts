import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";

/**
 * Paid AI calls allowed per signed-in user per hour, per feature. Set well
 * above what one student uses in an hour (a full direction-finder run is
 * about 20 calls), so only scripted use hits them.
 */
export const AI_HOURLY_LIMITS = {
  "direction-finder": 120,
  "direction-job": 20,
  "onboarding-chat": 80,
  "pathlab-chat": 120,
  "assessment-chat": 120,
  "north-star": 30,
} as const;

export type AiFeature = keyof typeof AI_HOURLY_LIMITS;

export const AI_LIMIT_MESSAGE =
  "You've used the AI a lot this hour. Please try again a little later.";

/**
 * Whether this user may make one more paid AI call for `feature` this hour.
 * Counted in Postgres, so the cap holds across server instances.
 *
 * Fails open: if the counter store errors, the student still gets an answer
 * (the error is logged). The cap protects spend, not data.
 */
export async function allowAiCall(userId: string, feature: AiFeature): Promise<boolean> {
  try {
    const result = await checkRateLimit(`ai:${feature}:${userId}`, AI_HOURLY_LIMITS[feature]);
    return result.allowed;
  } catch (error) {
    console.error(`[ai-limit] counter unavailable for ${feature}; allowing the call`, error);
    return true;
  }
}
