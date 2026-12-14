import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ElementIcon } from "@/components/hackathon/poster/elemental/element-icons";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { CERT_COPY, CERT_LOGOS, certificateCopy, eventDatesTh, teamLine, type CertificateKind } from "@/lib/hackathon/elemental/certificate";

import { accent, elementPhoto, elementWords } from "./ui";

/** A fixed scatter of the element's pixels in the fade: [left %, top %, size %]. */
const DRIFT: readonly (readonly [number, number, number])[] = [
  [30, 8, 0.5], [36, 17, 0.35], [27, 29, 0.5], [41, 36, 0.3], [33, 47, 0.5], [38, 58, 0.35],
  [29, 66, 0.5], [42, 73, 0.3], [35, 84, 0.5], [40, 93, 0.35], [25, 41, 0.35], [31, 78, 0.3],
  [28, 12, 0.35], [34, 24, 0.3], [32, 38, 0.35], [26, 55, 0.5], [37, 70, 0.3], [30, 90, 0.35],
];

/** The three prizes: the numeral's medal colour and its pixel shape, as the server draws them (pixelDigit). */
const PLACE: Partial<Record<CertificateKind, { color: string; rows: readonly string[] }>> = {
  first: { color: "#c8a24a", rows: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"] },
  second: { color: "#8f969d", rows: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"] },
  third: { color: "#b5713c", rows: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"] },
};

/** A size on the A4 (1754 units wide) as a share of the preview's width. */
const u = (units: number) => `${(units / 1754) * 100}cqw`;
/** A position down the A4 (1240 units tall). */
const y = (units: number) => `${(units / 1240) * 100}%`;

/**
 * A small live copy of the certificate on the name step, so the student sees
 * their name set in Trirong as they type. It follows the real file drawn on
 * the server (lib/og/elemental-certificate.ts, drawLandscape) position for
 * position: the team's place fading into the paper, the logotype,
 * "Certificate" and its award line, the name over its rule, the sentence and
 * the team, element and dates. The signature, the QR and the logos at the
 * foot are left out at this size.
 */
export function NamePreview({
  name,
  teamName,
  element,
  kind = "participation",
}: {
  name: string;
  teamName: string | null;
  element: ElementKey | null;
  kind?: CertificateKind;
}) {
  const words = elementWords(element);
  const color = accent(element);
  const copy = certificateCopy(kind, element);
  const place = PLACE[kind];
  const lastCol = place ? Math.max(...place.rows.map((r) => r.lastIndexOf("1"))) : 0;
  const fade = "linear-gradient(90deg, #000 0 57%, rgba(0,0,0,0.5) 70%, rgba(0,0,0,0.15) 82%, transparent 92%)";
  const thai = { fontFamily: EL_FONT.display } as const;
  const tag = { fontFamily: EL_FONT.mono, fontSize: u(15), color: "rgba(29,33,31,0.55)", letterSpacing: "0.04em" } as const;
  const fields = [
    teamName ? { label: "[ TEAM ]", value: teamLine(teamName), grow: true } : null,
    words ? { label: "[ ELEMENT ]", value: words.th, grow: false } : null,
    { label: "[ DATES ]", value: eventDatesTh(), grow: false },
  ].filter((f): f is { label: string; value: string; grow: boolean } => f !== null);
  return (
    <figure
      aria-label="ตัวอย่างเกียรติบัตร"
      className="relative overflow-hidden rounded-lg shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]"
      style={{ aspectRatio: "1754 / 1240", backgroundColor: EL.cream, color: EL.ink, containerType: "inline-size" }}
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
      <div className="absolute left-[3.2%]" style={{ top: y(880) }}>
        {element && <ElementIcon element={element} size={22} id="preview-icon" />}
      </div>
      {words && (
        <>
          <p className="absolute left-[3.2%] whitespace-nowrap leading-none" style={{ ...thai, top: y(1060), fontSize: u(68), fontWeight: 200, color: EL.cream }}>
            {words.th}
          </p>
          <p className="absolute left-[3.4%] whitespace-nowrap leading-none" style={{ fontFamily: EL_FONT.mono, top: y(1148), fontSize: u(20), color }}>
            [ {words.en} ]
          </p>
        </>
      )}

      {/* The text column: x 820 to 1654 of 1754. */}
      <div className="absolute inset-y-0 left-[46.75%] right-[5.7%]">
        {/* eslint-disable-next-line @next/next/no-img-element -- the event's logotype */}
        <img src={CERT_LOGOS.elementalDark} alt="" className="absolute left-0 w-auto" style={{ top: y(72), height: y(96) }} aria-hidden="true" />
        <p className="absolute left-0 whitespace-nowrap leading-none" style={{ ...thai, top: y(place ? 224 : 214), fontSize: u(place ? 112 : 124), fontWeight: 200 }}>
          {CERT_COPY.title}
        </p>
        {place ? (
          // A prize: the big pixel numeral with "Place" at its bottom right, and no other award line.
          <div className="absolute right-0 flex items-end" style={{ top: y(140), gap: u(16) }} aria-label={copy.award}>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${lastCol + 1}, ${u(38)})`, gridAutoRows: u(38) }} aria-hidden="true">
              {place.rows.flatMap((row, r) =>
                [...row.slice(0, lastCol + 1)].map((on, col) => <span key={`${r}-${col}`} style={{ backgroundColor: on === "1" ? place.color : "transparent" }} />),
              )}
            </div>
            <span className="whitespace-nowrap italic leading-none" style={{ ...thai, fontSize: u(52), fontWeight: 300 }}>
              Place
            </span>
          </div>
        ) : (
          <p
            className="absolute left-0 whitespace-nowrap italic leading-none"
            style={{ ...thai, top: y(copy.prize ? 346 : 352), fontSize: u(kind === "element" ? 54 : copy.prize ? 52 : 38), fontWeight: 300, color: copy.prize ? EL.ink : EL.inkSoft }}
          >
            {copy.award}
          </p>
        )}
        <p className="absolute left-0 whitespace-nowrap leading-none" style={{ ...thai, top: y(436), fontSize: u(26), color: EL.inkSoft }}>
          {CERT_COPY.presentedTh}
        </p>
        <p
          className="absolute inset-x-0 truncate leading-[1.5]"
          style={{ ...thai, top: y(486), fontSize: u(96), fontWeight: 200, color: name ? EL.ink : "rgba(29,33,31,0.35)" }}
        >
          {name || "ชื่อของเรา"}
        </p>
        <span className="absolute inset-x-0 block" style={{ top: y(629), height: "max(1px, 0.12cqw)", backgroundColor: "rgba(29,33,31,0.25)" }} />
        <p className="absolute inset-x-0 truncate leading-none" style={{ ...thai, top: y(668), fontSize: u(27) }}>
          {copy.bodyTh}
        </p>
        <div className="absolute inset-x-0 flex" style={{ top: y(746), gap: u(40) }}>
          {fields.map((f) => (
            <div key={f.label} className={f.grow ? "min-w-0 flex-1" : "shrink-0"}>
              <p className="whitespace-nowrap leading-none" style={tag}>
                {f.label}
              </p>
              <p className="truncate leading-[1.5]" style={{ ...thai, marginTop: u(10), fontSize: u(28) }}>
                {f.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}
