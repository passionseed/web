"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Person, World } from "../types";
import { reduce, type ActionName, type Actions, type Outcome } from "./reduce";
import { createWorld, WORLD_VERSION } from "./seed";

/**
 * The town, kept in this browser. Every page reads it with useWorld() and changes it
 * only through act(). Later this file is the only one that has to learn about a database.
 */
const WORLD_KEY = "passionseed:next:world";
const ME_KEY = "passionseed:next:me";

interface Saved {
  world: World;
  meId: string | null;
}

const start: Saved = { world: createWorld(), meId: null };
let current: Saved = start;
let loaded = false;
const listeners = new Set<() => void>();

const LISTS = ["people", "places", "problems", "requests", "teams", "projects", "evidence", "questions", "inquiries", "tips", "events"] as const;

/** A saved world is used only when it's whole and from this version. Anything else starts fresh. */
export function readWorld(raw: string | null): World | null {
  if (!raw) return null;
  try {
    const world = JSON.parse(raw) as World;
    const whole = world?.version === WORLD_VERSION && typeof world.now === "string" && typeof world.seq === "number" && LISTS.every((key) => Array.isArray(world[key]));
    return whole ? world : null;
  } catch {
    return null;
  }
}

function load(): Saved {
  try {
    return { world: readWorld(localStorage.getItem(WORLD_KEY)) ?? start.world, meId: localStorage.getItem(ME_KEY) };
  } catch {
    // Private windows and some in-app browsers block storage: play on, without saving.
    return current;
  }
}

function save(next: Saved): void {
  current = next;
  try {
    localStorage.setItem(WORLD_KEY, JSON.stringify(next.world));
    if (next.meId) localStorage.setItem(ME_KEY, next.meId);
    else localStorage.removeItem(ME_KEY);
  } catch {
    // Full or blocked storage: the world still works until the page closes.
  }
  listeners.forEach((listener) => listener());
}

/** Another tab changed the town: take its world, never write over it. */
function onStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== WORLD_KEY && event.key !== ME_KEY) return;
  current = load();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  if (!loaded) {
    loaded = true;
    current = load();
    queueMicrotask(() => listeners.forEach((item) => item()));
  }
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export interface Town {
  world: World;
  /** False on the server and for the first paint, before the saved town is read. */
  ready: boolean;
  /** Who you are in the preview, or undefined before you've picked. */
  me: Person | undefined;
  act: <Name extends ActionName>(name: Name, input: Actions[Name]) => Outcome;
  become: (personId: string) => void;
  /** Back to the starting town. */
  reset: () => void;
}

const TownContext = createContext<Town | null>(null);

export function WorldProvider({ children }: { children: ReactNode }) {
  const saved = useSyncExternalStore(subscribe, () => current, () => start);
  const ready = useSyncExternalStore(subscribe, () => loaded, () => false);

  const act = useCallback<Town["act"]>((name, input) => {
    // Read the newest saved town first, so a second tab can't be undone by this one.
    const latest = loaded ? load() : current;
    if (!latest.meId) return { ok: false, why: "เลือกก่อนว่าตอนนี้เป็นใคร" };
    const { world, outcome } = reduce(latest.world, latest.meId, name, input);
    if (outcome.ok) save({ ...latest, world });
    return outcome;
  }, []);
  const become = useCallback((personId: string) => save({ ...current, meId: personId }), []);
  const reset = useCallback(() => save({ world: createWorld(), meId: null }), []);

  const town = useMemo<Town>(
    () => ({ world: saved.world, ready, me: saved.world.people.find((person) => person.id === saved.meId), act, become, reset }),
    [saved, ready, act, become, reset]
  );
  return <TownContext.Provider value={town}>{children}</TownContext.Provider>;
}

export function useWorld(): Town {
  const town = useContext(TownContext);
  if (!town) throw new Error("useWorld() works only inside /next (WorldProvider)");
  return town;
}
