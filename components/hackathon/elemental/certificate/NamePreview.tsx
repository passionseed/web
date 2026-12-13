import type { ElementKey } from "@/components/hackathon/elemental/media";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { CERT_COPY, CERT_LOGOS, CERT_ORB_TILES, CERT_SPONSOR_LOGOS, teamLine } from "@/lib/hackathon/elemental/certificate";

import { accent, elementWords } from "./ui";

/** The landscape certificate's geometry (lib/og/elemental-certificate.ts), as percentages of its 1754 x 1240. */
const W = 1754;
const H = 1240;
const BAND = 150;
const ORB = { cx: 1330, cy: 545, r: 470, tile: 1080 * (470 / 946) };
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/**
 * A small live copy of the certificate on the name step, so the student sees
 * their name on it as they type. The real file is drawn on the server with
 * the same layout: the night ground, the Elemental orb with the team's
 * quarter lit, the paper band of logos. The signature is not drawn here.
 */
export function NamePreview({ name, teamName, element }: { name: string; teamName: string | null; element: ElementKey | null }) {
  const words = elementWords(element);
  const color = accent(element);
  const lit = (key: string) => !element || element === "aether" || element === key;
  return (
    <figure
      aria-label="ตัวอย่างเกียรติบัตร"
      className="relative overflow-hidden rounded-lg"
      style={{ aspectRatio: `${W} / ${H}`, backgroundColor: "#0c0c0b", color: EL.cream, boxShadow: "0 0 0 1px rgba(243,239,230,0.12), 0 20px 60px -20px rgba(0,0,0,0.9)" }}
    >
      {/* The orb: a glow, then the four quarters, the team's lit. */}
      <div
        className="absolute rounded-full"
        style={{ left: pct(ORB.cx - ORB.r, W), top: pct(ORB.cy - ORB.r, H), width: pct(ORB.r * 2, W), height: pct(ORB.r * 2, H), boxShadow: `0 0 40px ${color}66` }}
        aria-hidden="true"
      />
      <div
        className="absolute grid grid-cols-2"
        style={{ left: pct(ORB.cx - ORB.tile, W), top: pct(ORB.cy - ORB.tile, H), width: pct(ORB.tile * 2, W), height: pct(ORB.tile * 2, H), gap: "1.5px" }}
        aria-hidden="true"
      >
        {CERT_ORB_TILES.map((t) => (
          // eslint-disable-next-line @next/next/no-img-element -- the key art's quarter tiles
          <img
            key={t.key}
            src={t.src}
            alt=""
            className="h-full w-full"
            style={{ imageRendering: "pixelated", filter: lit(t.key) ? "none" : "grayscale(0.85) brightness(0.32)", transition: "filter 400ms" }}
          />
        ))}
      </div>
      {element === "aether" && (
        <div
          className="absolute rounded-full"
          style={{ left: pct(ORB.cx - ORB.r * 1.06, W), top: pct(ORB.cy - ORB.r * 1.06, H), width: pct(ORB.r * 2.12, W), height: pct(ORB.r * 2.12, H), border: `2px dotted ${EL.aetherViolet}` }}
          aria-hidden="true"
        />
      )}

      {/* The words. */}
      <div className="absolute flex flex-col" style={{ left: pct(110, W), top: pct(96, H), width: pct(720, W) }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the event's logo */}
        <img src={CERT_LOGOS.elementalLight} alt="" className="h-auto w-[45%]" aria-hidden="true" />
        <p className="mt-[8%] text-[clamp(16px,5vw,30px)] leading-tight" style={{ fontFamily: EL_FONT.display, fontWeight: 200 }}>
          {CERT_COPY.titleTh}
        </p>
        <p className="mt-[2%] truncate text-[clamp(15px,4.8vw,28px)] leading-[1.35]" style={{ fontFamily: EL_FONT.display, fontWeight: 200, color: name ? EL.cream : "rgba(243,239,230,0.35)" }}>
          {name || "ชื่อของเรา"}
        </p>
        <span className="mt-[2%] block h-px w-[95%]" style={{ background: `linear-gradient(90deg, ${color} 0 6%, rgba(243,239,230,0.22) 6%)` }} />
        <p className="mt-[3%] truncate text-[clamp(10px,2.6vw,13px)] leading-normal" style={{ fontFamily: EL_FONT.display, color: "rgba(243,239,230,0.85)" }}>
          {teamName ? teamLine(teamName) : null}
          {teamName && words ? " · " : null}
          {words && <span style={{ color }}>{words.th}</span>}
        </p>
      </div>

      {/* The paper band. */}
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-[2.5%] px-[6%]" style={{ height: pct(BAND, H), backgroundColor: "#f3f0e9" }} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={CERT_LOGOS.passionseedDark} alt="" className="h-[26%] w-auto" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={CERT_LOGOS.nextDecadeDark} alt="" className="h-[40%] w-auto" />
        <span className="mx-[1%] h-[50%] w-px" style={{ backgroundColor: "rgba(29,33,31,0.18)" }} />
        {CERT_SPONSOR_LOGOS.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className="h-[30%] w-auto max-w-[7%] object-contain mix-blend-multiply" />
        ))}
      </div>
    </figure>
  );
}
