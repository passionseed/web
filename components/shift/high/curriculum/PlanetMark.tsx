/**
 * A small static planet in its zone's colour: dark body, a coloured rim, a pale edge, as on the map.
 * The rim colours follow the map's zones (one colour of the rocket's rainbow per zone).
 */
const ZONE_RIM: Record<number, { deep: string; rim: string; edge: string }> = {
  1: { deep: "#6d1638", rim: "#f5132f", edge: "#f88a72" },
  2: { deep: "#6b2a12", rim: "#ff8a1f", edge: "#ffc78a" },
  3: { deep: "#5c1450", rim: "#f03aa6", edge: "#f9a3d0" },
  4: { deep: "#2f1a6b", rim: "#8b5cff", edge: "#c3b0ff" },
};

export function zoneColour(n: number): string {
  return (ZONE_RIM[n] ?? ZONE_RIM[1]).rim;
}

export function PlanetMark({ n, size = 40, className }: { n: number; size?: number; className?: string }) {
  const ink = ZONE_RIM[n] ?? ZONE_RIM[1];
  const id = `sh-curr-planet-${n}`;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={id} cx="0.42" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#0d1b24" />
          <stop offset="0.5" stopColor="#17222f" />
          <stop offset="0.64" stopColor={ink.deep} />
          <stop offset="0.82" stopColor={ink.rim} />
          <stop offset="1" stopColor={ink.edge} />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="16" fill={`url(#${id})`} />
      <circle cx="20" cy="20" r="16" fill="none" stroke={ink.edge} strokeOpacity="0.6" strokeWidth="1" />
    </svg>
  );
}

/** Three rocks in a row: the mark of an asteroid belt. */
export function BeltMark({ className }: { className?: string }) {
  return (
    <svg className={className} width="56" height="16" viewBox="0 0 56 16" aria-hidden="true" focusable="false">
      <circle cx="6" cy="9" r="3.5" fill="#cdd2e2" />
      <circle cx="22" cy="6" r="5" fill="#cdd2e2" />
      <circle cx="38" cy="10" r="3" fill="#cdd2e2" />
      <circle cx="50" cy="7" r="2.2" fill="#cdd2e2" />
    </svg>
  );
}
