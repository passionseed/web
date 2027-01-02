export type Provider = "discord" | "google";

/** Google and Discord otherwise sign the last account straight back in. */
export const CHOOSE_ACCOUNT: Record<Provider, Record<string, string>> = {
  google: { prompt: "select_account" },
  discord: { prompt: "consent" },
};

export function asProvider(value: unknown): Provider | null {
  return value === "google" || value === "discord" ? value : null;
}
