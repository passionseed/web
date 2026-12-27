/** The id the /shift-high brand rocket is drawn under, once per page (SkyDefs); everything else points at it with <use>. */
export const SHIP_ART_ID = "sh-ship-art";

/** The brand rocket inside another SVG, `length` units long, centred on (0, 0) with its nose along +x. */
export function ShipUse({ length }: { length: number }) {
  const h = (length * 80) / 280;
  return <use href={`#${SHIP_ART_ID}`} x={-length / 2} y={-h / 2} width={length} height={h} />;
}
