"use client";

import { motion, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { RfwLoading } from "./RfwLoading";
import { stillsReady } from "./stillsReady";
import { useOnScreenValue } from "./useOnScreenValue";
import { PSeed, idleFrame, usePseedBeat, useRevealPast } from "./rocket/MissionControl";

/**
 * The hero picture: a Saturn V standing on a winners' podium, the launch pad.
 * Stills rendered from our own 3D scene (scripts/rfw/HeroStudio.tsx), one
 * layer each, so the rocket can leave: as `launch` runs 0..1 the engines
 * light, the ground cloud rolls out and the rocket climbs out of the frame.
 *
 * Everything is placed in percent of a frame as tall as the stage (--H), so
 * the rocket, the podium and the P'Seeds on it keep together at any size. The
 * sky is sized on its own to cover the stage, with its horizon on the frame's.
 */

type Box = { left: number; top: number; width: number; height: number };
type Frame = {
  /** Width of the frame for a height of 1. */
  aspect: number;
  /** The horizon, as a share of the height. */
  horizon: number;
  rocket: Box;
  podium: Box;
  flame: Box;
  smoke: Box;
  /** Where P'Seeds stand: the tops of blocks 2 and 3 (centre x, top y), in percent. */
  second: [number, number];
  third: [number, number];
};

const box = (w: number, h: number, x: number, y: number, bw: number, bh: number): Box => ({
  left: (x / w) * 100,
  top: (y / h) * 100,
  width: (bw / w) * 100,
  height: (bh / h) * 100,
});

const WIDE: Frame = {
  aspect: 2560 / 1440,
  horizon: 0.84,
  rocket: box(2560, 1440, 1703, 17, 176, 1048),
  podium: box(2560, 1440, 0, 1000, 2560, 440),
  flame: box(2560, 1440, 1693, 1022, 192, 418),
  smoke: box(2560, 1440, 640, 748, 1920, 600),
  second: [61.2, 77.1],
  third: [79.6, 81],
};
const TALL: Frame = {
  aspect: 1080 / 2340,
  horizon: 0.823,
  rocket: box(1080, 2340, 449, 658, 180, 1112),
  podium: box(1080, 2340, 0, 1710, 1080, 630),
  flame: box(1080, 2340, 437, 1735, 212, 599),
  smoke: box(1080, 2340, 0, 1500, 1080, 560),
  second: [27.5, 78.1],
  third: [73.6, 80.5],
};

/** A box's place in each frame, as CSS variables: `.rfw-box` reads the pair that fits the screen. */
const place = (wide: Box, tall: Box) =>
  ({
    "--wl": `${wide.left}%`,
    "--wt": `${wide.top}%`,
    "--ww": `${wide.width}%`,
    "--wh": `${wide.height}%`,
    "--tl": `${tall.left}%`,
    "--tt": `${tall.top}%`,
    "--tw": `${tall.width}%`,
    "--th": `${tall.height}%`,
  }) as CSSProperties;

/** Landscape screens (and the pay page's band) get the wide picture, portrait phones the tall one. */
const WIDE_MEDIA = "(min-aspect-ratio: 5/8)";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** One still, filling its box. Only the version that fits the screen is downloaded. */
function Still({ name, band, style, first }: { name: string; band: boolean; style?: CSSProperties; first?: boolean }) {
  const src = (kind: "wide" | "tall") => `/request-for-winners/hero/${kind}-${name}.webp`;
  return (
    <picture>
      {!band && <source media={WIDE_MEDIA} srcSet={src("wide")} />}
      {/* Already sized, cropped and compressed: next/image adds nothing here. */}
      { }
      <img
        src={src(band ? "wide" : "tall")}
        alt=""
        decoding="async"
        fetchPriority={first ? "high" : "low"}
        className="absolute inset-0 h-full w-full max-w-none select-none"
        style={style}
      />
    </picture>
  );
}

const WIDE_RULES = `{--aspect:${WIDE.aspect};--hz:${WIDE.horizon};--fh:calc(var(--H) * .972);--ft:calc(var(--H) * .022);--left:calc(var(--rx, 71vw) - var(--fh) * ${WIDE.aspect} * 0.6995)}`;
/** On phones the picture is a little smaller and ends higher, so the button stands on open ground. */
const STAGE_CSS = `
.rfw-stage{--aspect:${TALL.aspect};--hz:${TALL.horizon};--fh:calc(var(--H) * .9);--ft:calc(var(--H) * .004);--left:calc(50vw - var(--fh) * ${TALL.aspect / 2})}
.rfw-wait{left:50%;top:52%}
.rfw-box{left:var(--tl);top:var(--tt);width:var(--tw);height:var(--th)}
.rfw-band${WIDE_RULES}
.rfw-band .rfw-wait{left:var(--rx,71vw)}
.rfw-band .rfw-box{left:var(--wl);top:var(--wt);width:var(--ww);height:var(--wh)}
@media ${WIDE_MEDIA}{
.rfw-stage${WIDE_RULES}
.rfw-wait{left:var(--rx,71vw)}
.rfw-box{left:var(--wl);top:var(--wt);width:var(--ww);height:var(--wh)}
}
.rfw-stage{--fw:calc(var(--fh) * var(--aspect));--sw:max(100vw,var(--fw));--skyh:calc(max(var(--sw) / var(--aspect), var(--H) * 1.12))}
.rfw-sky{width:calc(var(--skyh) * var(--aspect));height:var(--skyh);top:calc(var(--ft) + var(--fh) * var(--hz) - var(--skyh) * var(--hz))}
@keyframes rfw-flame{0%,100%{transform:scale(1,1)}25%{transform:scale(.96,1.05)}50%{transform:scale(1.03,.97)}75%{transform:scale(.98,1.03)}}
.rfw-flame{animation:rfw-flame .16s linear infinite;transform-origin:50% 0}
@media (prefers-reduced-motion: reduce){.rfw-flame{animation:none}}
`;

/**
 * Fills its (positioned) parent. Pass --H as the stage's height (svh or px),
 * and --rx for where the rocket stands across a wide stage (default 71vw).
 * `band` keeps the wide picture whatever the screen, for a short strip.
 */
export function LaunchStage({ launch, band = false }: { launch: MotionValue<number>; band?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // The exhaust and the cloud only show once the rocket lifts off: the picture itself comes first.
  const [standing, setStanding] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (ref.current) void stillsReady(ref.current).then(() => !cancelled && setStanding(true));
    return () => {
      cancelled = true;
    };
  }, []);
  const beat = usePseedBeat(useOnScreenValue(ref));
  const cheering = useRevealPast(launch, 0.06);
  const share = (v: number) => `calc(var(--H) * ${v.toFixed(4)})`;
  // Slow off the pad, then away: the climb goes with the square of time.
  const climb = useTransform(launch, (v) => share(-1.5 * Math.pow(clamp01((v - 0.08) / 0.7), 2)));
  const flame = useTransform(launch, [0.03, 0.1], [0, 1]);
  const smoke = useTransform(launch, [0.04, 0.14], [0, 1]);
  const roll = useTransform(launch, [0.04, 0.65], [0.5, 1.22]);
  // The camera goes up after it: the ground sinks, the sky follows more slowly.
  const ground = useTransform(launch, (v) => share(0.2 * Math.pow(clamp01((v - 0.28) / 0.6), 1.6)));
  const air = useTransform(launch, (v) => share(0.08 * Math.pow(clamp01((v - 0.28) / 0.6), 1.6)));
  const sides = "linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%)";
  const tail = "linear-gradient(180deg, #000 45%, transparent 96%)";
  // Smoke thins out at both ends and settles into the ground instead of ending on a line.
  const cloud: CSSProperties = {
    maskImage: `${sides}, linear-gradient(180deg, #000 80%, transparent 99%)`,
    maskComposite: "intersect",
    WebkitMaskImage: `${sides}, linear-gradient(180deg, #000 80%, transparent 99%)`,
    WebkitMaskComposite: "source-in",
  };
  const stand = (wide: [number, number], tall: [number, number]) =>
    place({ left: wide[0], top: wide[1], width: 0, height: 0 }, { left: tall[0], top: tall[1], width: 0, height: 0 });
  return (
    <div ref={ref} aria-hidden="true" className={`rfw-stage absolute inset-0 overflow-hidden bg-[#16100f] ${band ? "rfw-band" : ""}`}>
      <style>{STAGE_CSS}</style>
      {/* Behind the sky: the picture covers it on arrival, so it works before any script has run. */}
      <RfwLoading className="rfw-wait" />
      <motion.div className="rfw-sky absolute left-1/2" style={{ x: "-50%", y: air }}>
        <Still name="sky" band={band} first />
      </motion.div>
      <div className="absolute" style={{ left: "var(--left)", top: "var(--ft)", width: "var(--fw)", height: "var(--fh)" }}>
        <motion.div className="absolute inset-0 will-change-transform" style={{ y: climb }}>
          <motion.div className="rfw-box absolute" style={{ ...place(WIDE.flame, TALL.flame), opacity: flame }}>
            <div className="rfw-flame absolute inset-0">
              {standing && <Still name="flame" band={band} style={{ maskImage: tail, WebkitMaskImage: tail }} />}
            </div>
          </motion.div>
          <div className="rfw-box absolute" style={place(WIDE.rocket, TALL.rocket)}>
            <Still name="rocket" band={band} first />
          </div>
        </motion.div>
        <motion.div className="absolute inset-0 will-change-transform" style={{ y: ground }}>
          {/* The tarmac beyond the picture's edges, in its own colour. */}
          <div
            className="absolute -bottom-1/4 -left-[100vw] -right-[100vw] bg-[linear-gradient(180deg,#2a2023_0%,#1e1719_45%,#1a1416_100%)]"
            style={{ top: "calc(var(--hz) * 100% + 0.4%)" }}
          />
          <div className="rfw-box absolute" style={place(WIDE.podium, TALL.podium)}>
            <Still name="podium" band={band} first style={{ maskImage: sides, WebkitMaskImage: sides }} />
          </div>
          {[stand(WIDE.second, TALL.second), stand(WIDE.third, TALL.third)].map((style, i) => (
            <div key={i} className="rfw-box absolute" style={style}>
              <PSeed
                frame={cheering && beat >= 0 ? (beat % 4 < 2 ? "cheer" : "wink") : idleFrame(beat, i * 17)}
                step={1}
                wideStep={2}
                sheet={i === 0 ? "crew" : "crew2"}
                light="linear-gradient(90deg, rgba(255,170,90,0.28), rgba(40,30,90,0.3))"
                className="-translate-x-1/2 -translate-y-[93%]"
              />
            </div>
          ))}
          <motion.div
            className="rfw-box absolute origin-[55%_90%] will-change-transform"
            style={{ ...place(WIDE.smoke, TALL.smoke), opacity: smoke, scale: roll }}
          >
            {standing && <Still name="smoke" band={band} style={cloud} />}
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
