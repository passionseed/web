"use client";

import { useEffect } from "react";

import { ISLAND_PATH, SEEN_COOKIE, SEEN_KEY } from "@/lib/shift/islandDoor";

const YEAR_S = 365 * 24 * 3600;

/**
 * "Has been on the island" on this browser: a localStorage flag, mirrored in
 * a cookie scoped to the island so the server can open a signed-out visit at
 * the door without flashing the story first (lib/shift/islandDoor.ts). The
 * value is only "1": nothing about who the student is.
 */
export function markIslandSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Private mode or storage full: the cookie below still carries it.
  }
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${SEEN_COOKIE}=1; path=${ISLAND_PATH}; max-age=${YEAR_S}; samesite=lax${secure}`;
}

export function readIslandSeen(): boolean {
  try {
    if (window.localStorage.getItem(SEEN_KEY) === "1") return true;
  } catch {
    // Fall through to the cookie.
  }
  return document.cookie.split("; ").includes(`${SEEN_COOKIE}=1`);
}

/** Leaves the invitation for the door (a full load, so the server renders the door). */
export function goToDoor(href: string): void {
  window.location.replace(href);
}

/** Mounted with the game: marks this browser as one that has been on the island. Renders nothing. */
export function IslandSeenMark(): null {
  useEffect(() => {
    markIslandSeen();
  }, []);
  return null;
}
