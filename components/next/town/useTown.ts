"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { daysBetween, hourOf } from "@/lib/next/world/dates";
import { gateTeamOf, sceneOf } from "@/lib/next/world/scene";
import { newsSince, type TownNews } from "@/lib/next/world/news";
import { useWorld } from "@/lib/next/world/store";
import { TOWN_H, GATE_Y, spotOf } from "./art/layout";
import { paintTown, type Frame } from "./art/paint";
import { readShown, writeShown } from "./shown";
import { useTicker, wantsStill } from "./useTicker";

const NIGHT_MS = 2600;
const SAIL_MS = 3400;
const GATE_MS = 3200;
/** The camera arrives, waits a breath, then the doors lift. */
const GATE_WAIT_MS = 1300;

/** How big one art pixel is on this screen, and how wide the town is in art pixels. */
function useSize(): { zoom: number; width: number } {
  const [size, setSize] = useState({ zoom: 2, width: 195 });
  useEffect(() => {
    const fit = () => {
      const zoom = window.innerWidth < 700 ? 2 : 3;
      setSize({ zoom, width: Math.max(176, Math.ceil(document.documentElement.clientWidth / zoom)) });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return size;
}

/** Glides the page to a height, and gives up the moment a finger or wheel says otherwise. */
function glideTo(top: number, ms: number): () => void {
  if (wantsStill()) {
    window.scrollTo(0, top);
    return () => {};
  }
  const from = window.scrollY;
  const start = performance.now();
  let frame = 0;
  // The town is moving under the finger: the first touch only stops it, so nobody opens the wrong door.
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const stop = (event?: Event) => {
    if (event?.type === "pointerdown" && (event.target as Element | null)?.closest?.("[data-town]")) {
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 500);
    }
    cancelAnimationFrame(frame);
    for (const name of ["touchstart", "wheel", "pointerdown", "keydown"]) window.removeEventListener(name, stop);
  };
  for (const name of ["touchstart", "wheel", "pointerdown", "keydown"]) window.addEventListener(name, stop, { passive: true });
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    window.scrollTo(0, from + (top - from) * eased);
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  frame = requestAnimationFrame(step);
  return stop;
}

/** Everything that moves in the town: it plays what changed since this phone last looked. */
export function useTown(canvas: React.RefObject<HTMLCanvasElement | null>, focusPlaceId: string | undefined) {
  const { world, me, ready } = useWorld();
  const { zoom, width } = useSize();
  const gateTeam = gateTeamOf(me);
  // The gate opens in front of the makers who earned it. Until they've seen it, everyone else finds it shut.
  const gateUnseen = ready && me?.role !== "maker" && !readShown(world)?.gates[gateTeam];
  const scene = useMemo(() => sceneOf(world, me, gateUnseen), [world, me, gateUnseen]);
  const play = useRef<{ night?: { from: number; at: number }; boats: Record<string, { from: string; at: number }>; gateAt?: number }>({ boats: {} });
  const [gateDone, setGateDone] = useState(false);
  const [opening, setOpening] = useState(false);
  const [news, setNews] = useState<TownNews[]>([]);
  const arrived = useRef(false);

  // Before anyone is picked, the arrival panel covers the bottom third, so the place sits higher.
  const eye = me ? 0.48 : 0.36;
  const topOf = useCallback((artY: number) => Math.max(0, Math.min(TOWN_H * zoom - window.innerHeight, artY * zoom - window.innerHeight * eye)), [zoom, eye]);

  // Work out what to play, once per change.
  useEffect(() => {
    if (!ready) return;
    const shown = readShown(world);
    const now = performance.now();
    if (shown && daysBetween(shown.now, world.now) > 0) {
      play.current.night = { from: hourOf(shown.now), at: now };
      setNews(newsSince(world, shown.now));
    }
    for (const { team, placeId } of scene.boats) {
      const from = shown?.boats[team.id];
      if (from && from !== placeId) play.current.boats[team.id] = { from, at: now };
    }
    const gateOpens = Boolean(shown) && scene.gateOpen && !shown!.gates[gateTeam];
    if (gateOpens) {
      play.current.gateAt = now + GATE_WAIT_MS;
      setOpening(true);
      setGateDone(false);
      const done = setTimeout(() => setGateDone(true), wantsStill() ? 0 : GATE_WAIT_MS + GATE_MS);
      const stop = glideTo(topOf(GATE_Y + 20), 1200);
      arrived.current = true;
      writeShown(world, scene, gateTeam);
      return () => {
        clearTimeout(done);
        stop();
        setGateDone(true);
      };
    }
    writeShown(world, scene, gateTeam);
  }, [ready, world, scene, gateTeam, topOf]);

  // Arrive: from the gate down to where someone is waiting.
  useEffect(() => {
    if (!ready || !focusPlaceId) return;
    const place = world.places.find((item) => item.id === focusPlaceId);
    if (!place || (arrived.current && play.current.gateAt)) return;
    const first = !arrived.current;
    arrived.current = true;
    if (first) window.scrollTo(0, 0);
    return glideTo(topOf(spotOf(place, width).y - 20), first ? 1900 : 900);
    // Only a new place to look at moves the camera; the world changing under it does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focusPlaceId, width]);

  useTicker(canvas, (tick, now) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const { night, boats, gateAt } = play.current;
    let hour = hourOf(world.now);
    if (night && !wantsStill()) {
      const t = Math.min(1, (now - night.at) / NIGHT_MS);
      hour = (night.from + (hour + 24 - night.from) * t) % 24;
      if (t >= 1) play.current.night = undefined;
    }
    const sailing: Frame["sailing"] = {};
    for (const [team, trip] of Object.entries(boats)) sailing[team] = { from: trip.from, done: wantsStill() ? 1 : Math.min(1, (now - trip.at) / SAIL_MS) };
    const gate = !scene.gateOpen ? 0 : gateAt && !wantsStill() ? Math.min(1, Math.max(0, (now - gateAt) / GATE_MS)) : 1;
    // Only what's on screen is redrawn, with a margin so a quick scroll never shows an old strip.
    // A still town is painted once, all of it.
    const still = wantsStill();
    const top = still ? 0 : Math.max(0, Math.floor((window.scrollY - 200) / zoom));
    const bottom = still ? TOWN_H : Math.min(TOWN_H, Math.ceil((window.scrollY + window.innerHeight + 200) / zoom));
    if (bottom > top) paintTown(ctx, { scene, width, whole: true, x: 0, y: top, w: width, h: bottom - top, hour, tick, gate, sailing });
  });

  const look = useCallback((placeId: string) => {
    const place = world.places.find((item) => item.id === placeId);
    if (place) glideTo(topOf(spotOf(place, width).y - 20), 900);
  }, [world.places, width, topOf]);

  return { zoom, width, scene, news, look, closeNews: () => setNews([]), gateMoving: opening && !gateDone, gateJustOpened: opening && gateDone && scene.gateOpen, closeGate: () => { play.current.gateAt = undefined; setOpening(false); } };
}
