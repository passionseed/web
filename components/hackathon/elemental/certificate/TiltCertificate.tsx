"use client";

import { useEffect, useRef } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { CERT_LAYER_COUNT } from "@/lib/hackathon/elemental/certificate";

/**
 * The CERT_LAYER_COUNT layers in the sprite the server draws
 * (renderCertificateLayers and renderCertificateStoryLayers in
 * lib/og/elemental-certificate.ts), top to bottom: the photo, the print on
 * the paper, then the loose pieces far, mid and near.
 */
const LAYERS = [
  // The photo sits back: it moves against the tilt, a touch larger so its edges never show.
  { shift: -1.4, scale: 1.04 },
  // The print is the card itself.
  { shift: 0, scale: 1 },
  // The pieces float off it, the nearer the further.
  { shift: 1, scale: 1 },
  { shift: 2.1, scale: 1 },
  { shift: 3.4, scale: 1 },
] as const satisfies readonly unknown[] & { length: typeof CERT_LAYER_COUNT };

/** Degrees of tilt at the card's edge. */
const TILT = { x: 9, y: 7 };
/** After this long without input the card sways on its own. */
const IDLE_MS = 2500;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

type OrientationPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * The certificate on the page as a card you can tilt: with the mouse, a drag
 * across it, or the phone's own tilt. The photo sinks back and the loose
 * pieces float forward, each depth at its own pace. Left alone it sways
 * slowly. The parent shows the flat image instead when motion is reduced.
 */
export function TiltCertificate({
  src,
  aspect,
  alt,
  onLoad,
  onError,
  children,
}: {
  /** The layer sprite: the A4 or story image route with ?layers=1. */
  src: string;
  /** The card's shape, as a CSS aspect-ratio ("1754 / 1240", "1080 / 1920"). */
  aspect: string;
  alt: string;
  onLoad: () => void;
  onError: () => void;
  children?: React.ReactNode;
}) {
  const card = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const sheen = useRef<HTMLDivElement>(null);
  const target = useRef({ x: 0, y: 0, at: -Infinity });
  const handlers = useRef({ onLoad, onError });
  useEffect(() => {
    handlers.current = { onLoad, onError };
  });

  // Load the sprite once, then report.
  useEffect(() => {
    const img = new Image();
    img.onload = () => handlers.current.onLoad();
    img.onerror = () => handlers.current.onError();
    img.src = src;
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  // One loop eases the card toward where the input points, and sways when idle. It rests off screen.
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    let raf = 0;
    let visible = true;
    const current = { x: 0, y: 0 };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(el);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      const t = target.current;
      const idle = now - t.at > IDLE_MS;
      const tx = idle ? Math.sin(now / 2300) * 0.5 : t.x;
      const ty = idle ? Math.cos(now / 3100) * 0.35 : t.y;
      current.x += (tx - current.x) * 0.08;
      current.y += (ty - current.y) * 0.08;
      const { x, y } = current;
      el.style.transform = `rotateX(${(-y * TILT.y).toFixed(3)}deg) rotateY(${(x * TILT.x).toFixed(3)}deg)`;
      LAYERS.forEach((l, i) => {
        const node = layers.current[i];
        if (node) node.style.transform = `translate3d(${(x * l.shift).toFixed(3)}%, ${(y * l.shift).toFixed(3)}%, 0) scale(${l.scale})`;
      });
      if (sheen.current) {
        sheen.current.style.background = `radial-gradient(circle at ${50 + x * 45}% ${50 + y * 45}%, rgba(255,255,255,0.16), rgba(255,255,255,0) 55%)`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  // The phone's tilt, where the browser gives it (iOS asks on the first tap; see below).
  useEffect(() => {
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      target.current = { x: clamp(e.gamma / 20), y: clamp((e.beta - 40) / 20), at: performance.now() };
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => window.removeEventListener("deviceorientation", onTilt);
  }, []);

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    target.current = { x: clamp(((e.clientX - r.left) / r.width) * 2 - 1), y: clamp(((e.clientY - r.top) / r.height) * 2 - 1), at: performance.now() };
  };

  return (
    <div
      className="w-full"
      style={{ perspective: "1100px", touchAction: "pan-y" }}
      onPointerMove={point}
      onPointerDown={(e) => {
        point(e);
        // iOS keeps the phone's tilt behind a permission that only a tap can ask for.
        const ask = (window.DeviceOrientationEvent as unknown as OrientationPermission | undefined)?.requestPermission;
        if (typeof ask === "function") ask().catch(() => undefined);
      }}
      onPointerLeave={() => {
        target.current = { ...target.current, at: -Infinity };
      }}
    >
      <div
        ref={card}
        role="img"
        aria-label={alt}
        className="relative overflow-hidden rounded-lg shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
        style={{ aspectRatio: aspect, backgroundColor: EL.cream, willChange: "transform" }}
      >
        {LAYERS.map((l, i) => (
          <div
            key={i}
            ref={(node) => {
              layers.current[i] = node;
            }}
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              backgroundImage: `url("${src}")`,
              backgroundSize: `100% ${LAYERS.length * 100}%`,
              backgroundPosition: `0 ${(i / (LAYERS.length - 1)) * 100}%`,
              backgroundRepeat: "no-repeat",
              transform: `scale(${l.scale})`,
              willChange: "transform",
            }}
          />
        ))}
        <div ref={sheen} aria-hidden="true" className="pointer-events-none absolute inset-0 mix-blend-soft-light" />
        {children}
      </div>
    </div>
  );
}
