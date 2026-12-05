/** Local only: sample renders of the Elemental country for review. Not shipped. */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderIsland } from "../../lib/elemental/island/render";
import { candidateSlots, SECTOR_ORDER, type SectorElement } from "../../lib/elemental/island/sectors";
import { country } from "../../lib/elemental/island/country";

const OUT = process.argv[2];
const COUNTS: Record<SectorElement, number> = { aether: 38, water: 32, fire: 22, air: 20, earth: 17 };
const plots = SECTOR_ORDER.flatMap((e) =>
  candidateSlots(e).slice(0, COUNTS[e]).map((slot, k) => ({ slot, element: e, counted: (slot * 7 + k) % 9, lit: slot % 5 === 0, badges: slot % 4 }))
);
const scene = { plots: plots.map((p) => ({ ...p, sector: p.element, stage: Math.min(7, p.counted) })) };
writeFileSync(join(OUT, "country-landscape.png"), renderIsland(scene, { layout: "landscape" }).png);
writeFileSync(join(OUT, "country-portrait.png"), renderIsland(scene, { layout: "portrait" }).png);
writeFileSync(join(OUT, "country-sick.png"), renderIsland(scene, { layout: "landscape", health: { fire: 0.3, water: 0.6 } }).png);
if (process.argv.includes("--web")) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { renderWebIslandGif } = require("../../bot/src/elemental/webIsland");
  const r = renderWebIslandGif(scene, { layout: "landscape", campfire: 6, visitors: 4 });
  writeFileSync(join(OUT, "country-web.gif"), r.gif);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { renderElementalGif } = require("../../lib/elemental/island/gif");
  writeFileSync(join(OUT, "country-plain.gif"), renderElementalGif(scene, { layout: "landscape" }).gif);
}
console.log(JSON.stringify(country().stats), plots.length, "plots");

if (process.argv.includes("--regions")) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createCanvas, loadImage } = require("@napi-rs/canvas");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { REGION_HEARTS, isWet } = require("../../lib/elemental/island/country");
  void (async () => {
    const c = country();
    const img = await loadImage(join(OUT, "country-landscape.png"));
    const cv = createCanvas(1600, 896);
    const ctx = cv.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const tint: Record<SectorElement, string> = { water: "56,201,194", earth: "154,100,52", air: "218,214,204", fire: "236,100,36", aether: "157,123,255" };
    for (let y = 0; y < 56; y++) for (let x = 0; x < 100; x++) {
      const k = y * 100 + x;
      if (c.kind[k] === 0) continue;
      ctx.fillStyle = `rgba(${tint[SECTOR_ORDER[c.region[k]]]},0.35)`;
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
    ctx.strokeStyle = "#111"; ctx.lineWidth = 3;
    for (let y = 0; y < 56; y++) for (let x = 0; x < 100; x++) {
      const k = y * 100 + x;
      if (isWet(c.kind[k])) continue;
      if (x < 99 && !isWet(c.kind[k + 1]) && c.region[k + 1] !== c.region[k]) { ctx.beginPath(); ctx.moveTo(x * 16 + 16, y * 16); ctx.lineTo(x * 16 + 16, y * 16 + 16); ctx.stroke(); }
      if (y < 55 && !isWet(c.kind[k + 100]) && c.region[k + 100] !== c.region[k]) { ctx.beginPath(); ctx.moveTo(x * 16, y * 16 + 16); ctx.lineTo(x * 16 + 16, y * 16 + 16); ctx.stroke(); }
    }
    const label: Record<SectorElement, string> = { water: "WATER: lakes + delta", earth: "EARTH: forest + farms", air: "AIR: mountains + cliffs", fire: "FIRE: volcano", aether: "AETHER: highland + plaza" };
    ctx.font = "bold 30px sans-serif"; ctx.textAlign = "center";
    for (const e of SECTOR_ORDER) {
      const h = REGION_HEARTS[e];
      const tx = h.x * 16, ty = h.y * 16 - (e === "aether" ? 70 : 0);
      ctx.lineWidth = 7; ctx.strokeStyle = "#000"; ctx.strokeText(`${label[e]} (${c.stats.capacity[e]} spots)`, tx, ty);
      ctx.fillStyle = "#fff"; ctx.fillText(`${label[e]} (${c.stats.capacity[e]} spots)`, tx, ty);
    }
    writeFileSync(join(OUT, "country-regions.png"), cv.toBuffer("image/png"));
  })();
}
