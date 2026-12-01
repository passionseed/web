/**
 * @jest-environment node
 */
import { EventEmitter } from "node:events";
import net from "node:net";
import os from "node:os";
import path from "node:path";

import type { Client } from "discord.js";

import {
  ELEMENTAL_POOL_TIMEOUTS,
  ELEMENTAL_STOP_TIMEOUT_MS,
  boundedStop,
  createElementalPool,
  startElemental,
} from "../index";

/**
 * Elemental shares the SHIFT bot's process, and the bot stops its modules one
 * after another before it leaves the gateway. A database that never answers
 * must not hold that shutdown: the elemental pool has a connect deadline, and
 * the module's stop gives up after a few seconds.
 */

/** A TCP server that accepts connections and never says a word, like a pooler that hangs. */
async function silentServer(): Promise<{ url: string; close: () => Promise<void> }> {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => undefined);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  return {
    url: `postgresql://elemental_bot:stub@127.0.0.1:${port}/postgres`,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

let errorSpy: jest.SpyInstance;
let logSpy: jest.SpyInstance;
beforeEach(() => {
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
  logSpy = jest.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  errorSpy.mockRestore();
  logSpy.mockRestore();
});

describe("the elemental pool has deadlines", () => {
  test("connect and idle timeouts are set (pg has none by default)", async () => {
    const pool = createElementalPool("postgresql://elemental_bot:stub@127.0.0.1:5432/postgres");
    const options = (pool as unknown as { options: Record<string, unknown> }).options;
    expect(options.connectionTimeoutMillis).toBe(ELEMENTAL_POOL_TIMEOUTS.connectionTimeoutMillis);
    expect(options.idleTimeoutMillis).toBe(ELEMENTAL_POOL_TIMEOUTS.idleTimeoutMillis);
    expect(ELEMENTAL_POOL_TIMEOUTS.connectionTimeoutMillis).toBeGreaterThan(0);
    expect(ELEMENTAL_POOL_TIMEOUTS.connectionTimeoutMillis).toBeLessThanOrEqual(10_000);
    await pool.end();
  });

  test("a query against a database that never answers fails at the connect deadline", async () => {
    const db = await silentServer();
    const pool = createElementalPool(db.url, { connectionTimeoutMillis: 200 });
    const started = Date.now();
    await expect(pool.query("select 1")).rejects.toThrow(/timeout/i);
    expect(Date.now() - started).toBeLessThan(2_000);
    await pool.end();
    await db.close();
  });
});

describe("boundedStop", () => {
  test("a stop that never finishes is left behind after the deadline", async () => {
    const started = Date.now();
    await expect(boundedStop(() => new Promise<void>(() => undefined), 100)).resolves.toBe("timed out");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("a stop that throws is logged, never rethrown", async () => {
    await expect(boundedStop(async () => Promise.reject(new TypeError("boom")), 1_000)).resolves.toBe("failed");
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("TypeError"));
  });

  test("a stop that throws after the deadline leaves no unhandled rejection", async () => {
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    try {
      const late = () => new Promise<void>((_, reject) => setTimeout(() => reject(new Error("late")), 50));
      await expect(boundedStop(late, 10)).resolves.toBe("timed out");
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });

  test("a normal stop resolves as stopped", async () => {
    await expect(boundedStop(async () => undefined, 1_000)).resolves.toBe("stopped");
  });

  test("the default deadline is a few seconds", () => {
    expect(ELEMENTAL_STOP_TIMEOUT_MS).toBeGreaterThan(0);
    expect(ELEMENTAL_STOP_TIMEOUT_MS).toBeLessThanOrEqual(10_000);
  });
});

describe("startElemental's stop never holds the shared bot", () => {
  test("stop returns within its deadline while the heartbeat waits on a silent database", async () => {
    const db = await silentServer();
    const client = new EventEmitter() as unknown as Client;
    // connectionTimeoutMillis 0 is pg's "wait forever": the worst case the deadline must cover.
    const elemental = await startElemental(
      client,
      { guildIds: ["800000000000000001"], databaseUrl: db.url, cardUrl: null, cardSecret: null },
      {
        healthFile: path.join(os.tmpdir(), `elemental-shutdown-test-${process.pid}`),
        stopTimeoutMs: 300,
        poolTimeouts: { connectionTimeoutMillis: 0 },
      },
    );
    const started = Date.now();
    await elemental.stop();
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("stop took over 300 ms"));
    // Let the stuck connections fail so nothing is left running after the test.
    await db.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
});
