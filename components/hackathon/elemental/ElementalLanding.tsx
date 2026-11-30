import { ElementalExperience } from "./ElementalExperience";
import { trirong } from "./fonts";

/**
 * /hackathon: The Next Decade, Elemental.
 * Cinematic landing experience built on the Elemental media reel, looping key
 * visual scene, and five corrupted-place films. All dates, prices, prizes, and
 * schedule rows come strictly from ../poster/elemental/facts.ts.
 */
export function ElementalLanding({ joinHref, open, shareLive = false }: { joinHref: string; open: boolean; shareLive?: boolean }) {
  // Variant B of the landing A/B test (lib/hackathon/elemental/ab.ts). The marker lets a
  // plain fetch of the page tell the variants apart; display: contents keeps it out of layout.
  return (
    <div data-elemental-variant="b" style={{ display: "contents" }}>
      <ElementalExperience joinHref={joinHref} open={open} fontClassName={trirong.variable} shareLive={shareLive} />
    </div>
  );
}
