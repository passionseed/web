import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { LobbyTeam } from "@/lib/hackathon/elemental/lobby";

import { v } from "../share/ui";
import { StyledTeamName } from "../team-style/StyledTeamName";
import styles from "./lobby.module.css";

/**
 * One team's tile in the waiting room: its board name in its own style, in
 * the dark board's colours; a paid team without a board name shows its
 * placeholder ("ทีมปริศนา" + a code), plain, dimmed and dashed. The lobby
 * and the home's preview both draw a team with this, so the preview is
 * exactly what the room shows. Needs the ground surface's variables
 * (surfaceVars("ground")), Trirong and teamStyleFonts on a wrapper.
 */

// copy: placeholder — Angpao rewrites
export const placeholderLabel = (name: string) => `${name} (ยังไม่ตั้งชื่อ)`;

/** The name's size: a phone tile, or the projector's. */
export const tileNameSize = (tv: boolean) => (tv ? 40 : 22);

/** A paid team without a board name: its placeholder, plain and dim (no custom style). */
function PlaceholderName({ name, size }: { name: string; size: number }) {
  return (
    <span aria-label={placeholderLabel(name)} style={{ fontFamily: EL_FONT.body, fontSize: size, lineHeight: 1.35, color: v.secondary, opacity: 0.7 }}>
      {name}
    </span>
  );
}

/** A list item: put it in a <ul>. */
export function LobbyTile({ team, pop = false, delay = 0, tv = false }: { team: Pick<LobbyTeam, "name" | "style" | "placeholder">; pop?: boolean; delay?: number; tv?: boolean }) {
  const size = tileNameSize(tv);
  return (
    <li
      className={`${team.placeholder ? styles.placeholder : styles.tile} ${pop ? styles.pop : ""} inline-flex max-w-full items-center ${tv ? "px-5 py-3" : "px-3 py-2"}`}
      style={pop ? { animationDelay: `${delay}ms` } : undefined}
    >
      {team.placeholder ? (
        <PlaceholderName name={team.name} size={size} />
      ) : (
        <StyledTeamName name={team.name} style={team.style} sizeStyle={{ fontSize: size, lineHeight: 1.35 }} />
      )}
    </li>
  );
}
