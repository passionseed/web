import {
  SIGNIN_RETRY_TTL_MS,
  armDiscordSignInRetry,
  disarmDiscordSignInRetry,
  takeDiscordSignInRetry,
} from "../discord-signin-retry";

const TOKEN = "0123456789abcdef0123456789abcdef";
const OTHER_TOKEN = "fedcba9876543210fedcba9876543210";
const NOW = 1_800_000_000_000;

function memoryStore() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

describe("the one automatic Discord sign-in after a refused link", () => {
  it("allows one retry for the sign-up whose press left the mark", () => {
    const store = memoryStore();
    armDiscordSignInRetry(TOKEN, store, NOW);
    expect(takeDiscordSignInRetry(TOKEN, store, NOW + 30_000)).toBe(true);
    // A second failure, a reload or the back button finds nothing: no loop.
    expect(takeDiscordSignInRetry(TOKEN, store, NOW + 31_000)).toBe(false);
  });

  it("never retries without a press in this browser (a shared ?discord=identity_taken link)", () => {
    expect(takeDiscordSignInRetry(TOKEN, memoryStore(), NOW)).toBe(false);
  });

  it("never retries for another sign-up, and spends the mark anyway", () => {
    const store = memoryStore();
    armDiscordSignInRetry(OTHER_TOKEN, store, NOW);
    expect(takeDiscordSignInRetry(TOKEN, store, NOW)).toBe(false);
    expect(store.items.size).toBe(0);
  });

  it("ignores a mark older than the owner's state, or from the future", () => {
    const store = memoryStore();
    armDiscordSignInRetry(TOKEN, store, NOW);
    expect(takeDiscordSignInRetry(TOKEN, store, NOW + SIGNIN_RETRY_TTL_MS)).toBe(false);
    armDiscordSignInRetry(TOKEN, store, NOW + 60_000);
    expect(takeDiscordSignInRetry(TOKEN, store, NOW)).toBe(false);
  });

  it("drops the mark when the link fell back to a plain sign-in", () => {
    const store = memoryStore();
    armDiscordSignInRetry(TOKEN, store, NOW);
    disarmDiscordSignInRetry(store);
    expect(takeDiscordSignInRetry(TOKEN, store, NOW)).toBe(false);
  });

  it("treats broken or missing storage as no retry", () => {
    const store = memoryStore();
    store.items.set("el_discord_signin_retry", "{not json");
    expect(takeDiscordSignInRetry(TOKEN, store, NOW)).toBe(false);
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => armDiscordSignInRetry(TOKEN, throwing, NOW)).not.toThrow();
    expect(takeDiscordSignInRetry(TOKEN, throwing, NOW)).toBe(false);
    expect(takeDiscordSignInRetry(TOKEN, null, NOW)).toBe(false);
  });
});
