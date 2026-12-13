import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ElementIcon } from "@/components/hackathon/poster/elemental/element-icons";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { CERT_COPY, CERT_LOGOS, teamLine } from "@/lib/hackathon/elemental/certificate";

import { accent, elementPhoto, elementWords } from "./ui";

/** A fixed scatter of the element's pixels in the fade: [left %, top %, size %]. */
const DRIFT: readonly (readonly [number, number, number])[] = [
  [30, 8, 0.5], [36, 17, 0.35], [27, 29, 0.5], [41, 36, 0.3], [33, 47, 0.5], [38, 58, 0.35],
  [29, 66, 0.5], [42, 73, 0.3], [35, 84, 0.5], [40, 93, 0.35], [25, 41, 0.35], [31, 78, 0.3],
  [28, 12, 0.35], [34, 24, 0.3], [32, 38, 0.35], [26, 55, 0.5], [37, 70, 0.3], [30, 90, 0.35],
];

/**
 * A small live copy of the certificate on the name step, so the student sees
 * their name set in Trirong as they type. The real file is drawn on the
 * server (lib/og/elemental-certificate.ts) with the same layout: the team's
 * place fading into the paper, the Elemental logotype, the name. The
 * signature, the QR and the logos at the foot are left out at this size.
 */
export function NamePreview({ name, teamName, element }: { name: string; teamName: string | null; element: ElementKey | null }) {
  const words = elementWords(element);
  const color = accent(element);
  const fade = "linear-gradient(90deg, #000 0 57%, rgba(0,0,0,0.5) 70%, rgba(0,0,0,0.15) 82%, transparent 92%)";
  return (
    <figure
      aria-label="ตัวอย่างเกียรติบัตร"
      className="relative overflow-hidden rounded-lg shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]"
      style={{ aspectRatio: "1754 / 1240", backgroundColor: EL.cream, color: EL.ink }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the element's place, whole */}
      <img
        src={elementPhoto(element)}
        alt=""
        className="absolute inset-y-0 left-0 h-full w-[47%] object-cover"
        style={{ filter: "saturate(0.75)", maskImage: fade, WebkitMaskImage: fade }}
      />
      <div aria-hidden="true">
        {DRIFT.map(([l, t, s], i) => (
          <span key={i} className="absolute" style={{ left: `${l}%`, top: `${t}%`, width: `${s}%`, aspectRatio: "1", backgroundColor: color, opacity: 0.9 - (l - 25) / 25 }} />
        ))}
      </div>
      <div className="absolute bottom-[6%] left-[3.5%]">
        {element && <ElementIcon element={element} size={22} id="preview-icon" />}
        {words && (
          <p className="mt-1 text-[clamp(12px,3.2vw,18px)] leading-normal" style={{ fontFamily: EL_FONT.display, fontWeight: 200, color: EL.cream }}>
            {words.th}
          </p>
        )}
      </div>
      <div className="absolute inset-y-0 left-[46.75%] right-[5.7%] flex flex-col justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- the event's logotype */}
        <img src={CERT_LOGOS.elementalDark} alt="" className="mb-[6%] h-auto w-[55%]" aria-hidden="true" />
        <p className="text-[clamp(16px,5vw,30px)] leading-tight" style={{ fontFamily: EL_FONT.display, fontWeight: 200 }}>
          {CERT_COPY.titleTh}
        </p>
        <p
          className="mt-0.5 truncate text-[clamp(14px,4.6vw,28px)] leading-[1.35]"
          style={{ fontFamily: EL_FONT.display, fontWeight: 200, color: name ? EL.ink : "rgba(29,33,31,0.35)" }}
        >
          {name || "ชื่อของเรา"}
        </p>
        <span className="mt-[2%] block h-px w-full" style={{ backgroundColor: "rgba(29,33,31,0.25)" }} />
        <p className="mt-[3%] truncate text-[clamp(10px,2.6vw,13px)] leading-normal" style={{ fontFamily: EL_FONT.display }}>
          {[teamName ? teamLine(teamName) : null, words?.th].filter(Boolean).join(" · ")}
        </p>
      </div>
    </figure>
  );
}
