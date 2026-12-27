/**
 * @jest-environment node
 */
import type { ElementalRuntime } from "../context";
import { PSEED_FALLBACK, pseedIcon } from "../pseedIcon";

type Emoji = { name: string; available?: boolean; toString: () => string };
const emoji = (name: string, id: string): Emoji => ({ name, toString: () => `<:${name}:${id}>` });
const list = (items: Emoji[]) => ({ find: (fn: (e: Emoji) => boolean) => items.find(fn) });

function runtime(guild: Emoji[], app: Emoji[] | "fails" | null): ElementalRuntime {
  const fetch = jest.fn(async () => {
    if (app === "fails") throw new Error("nope");
    return list(app ?? []);
  });
  return {
    client: {
      guilds: { cache: new Map([["g1", { emojis: { cache: list(guild) } }]]) },
      application: app === null ? null : { emojis: { fetch } },
    },
  } as unknown as ElementalRuntime;
}

describe("pseedIcon", () => {
  beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => {}));

  it("uses the server's own pseed emoji first", async () => {
    expect(await pseedIcon(runtime([emoji("pseed", "1")], [emoji("pseed", "2")]), "g1")).toBe("<:pseed:1>");
  });

  it("then the bot application's pseed emoji", async () => {
    expect(await pseedIcon(runtime([emoji("other", "9")], [emoji("pseed", "2")]), "g1")).toBe("<:pseed:2>");
  });

  it("falls back to a seedling when there is none, or the lookup fails", async () => {
    expect(await pseedIcon(runtime([], []), "g1")).toBe(PSEED_FALLBACK);
    expect(await pseedIcon(runtime([], "fails"), "g1")).toBe(PSEED_FALLBACK);
    expect(await pseedIcon(runtime([], null), "g1")).toBe(PSEED_FALLBACK);
  });

  it("looks up once per 10 minutes per server", async () => {
    const rt = runtime([], []);
    expect(await pseedIcon(rt, "g1", 0)).toBe(PSEED_FALLBACK);
    (rt.client.guilds.cache as unknown as Map<string, unknown>).set("g1", { emojis: { cache: list([emoji("pseed", "7")]) } });
    expect(await pseedIcon(rt, "g1", 60_000)).toBe(PSEED_FALLBACK);
    expect(await pseedIcon(rt, "g1", 11 * 60_000)).toBe("<:pseed:7>");
  });
});
