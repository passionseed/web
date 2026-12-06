/** Local only: sample renders of the Elemental country for review (made-up team names). Not shipped. Usage: npx tsx scripts/elemental/local-country-samples.ts <out-dir> [terrain|elements|web|portrait|land|all] */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import sharp from "sharp";
import { renderIsland } from "../../lib/elemental/island/render";
import { candidateSlots, SECTOR_ORDER, sectorOf, type SectorElement } from "../../lib/elemental/island/sectors";
import { COUNTRY_PCX, COUNTRY_PCY, country } from "../../lib/elemental/island/country";
import { elementalLayout } from "../../lib/elemental/island/layout";

const OUT = process.argv[2];
const only = process.argv[3] ?? "all";
const FAMILY = "Preview Names";
GlobalFonts.registerFromPath(join(process.cwd(), "lib/shift-round/certificate/fonts/BaiJamjuree-Bold.ttf"), FAMILY);
const names = { createCanvas: (w: number, h: number) => createCanvas(w, h), family: FAMILY };
const COUNTS: Record<SectorElement, number> = { aether: 38, water: 32, fire: 22, air: 20, earth: 17 };
const NAMES = ["ปุ๋ยหมักชุมชนบ้านเรา", "Clean Canal Crew", "น้ำใสใจจริง", "EcoLoop", "ถุงผ้าเปลี่ยนโลก", "Solar Snack", "ลมหายใจเมือง", "Smart Bin Lab", "ไฟป่าไม่มา", "Rain Catchers", "ห้องเรียนสีเขียว", "Byte Garden", "ข้าวหอมคืนถิ่น", "Air Quality Heroes", "เมล็ดพันธุ์ใหม่", "Fixit Café", "ขยะแลกไข่", "Mekong Minds", "ป่าในเมือง", "Ocean Patch", "รถไฟฟ้าชุมชน", "ฝุ่นจิ๋วต้องไป", "Kind Kitchen", "ผักบนดาดฟ้า", "GreenPulse", "แอปเตือนน้ำท่วม", "Team Nova", "Bike2School", "เด็กไทยรักษ์ทะเล", "Plastic Detectives", "ครัวชุมชน", "Hydroponics for All", "สมุนไพรใกล้ตัว", "Wildfire Watchers", "ห้องสมุดเคลื่อนที่", "SeedBank", "ลดโลกร้อนด้วยมือเรา", "Coral Kids", "บ้านดินอุ่นใจ", "Night Market Recyclers"];
const plots = SECTOR_ORDER.flatMap((e) =>
  candidateSlots(e).slice(0, COUNTS[e]).map((slot, k) => ({ slot, element: e, counted: 3 + ((slot * 7 + k) % 6), lit: slot % 5 === 0, badges: slot % 4, name: NAMES[(slot * 5 + k) % NAMES.length] }))
);
const scene = { plots: plots.map((p) => ({ ...p, sector: sectorOf(p.slot)!, stage: Math.min(7, p.counted) })) };
const t0 = performance.now();
if (only === "all" || only === "terrain") writeFileSync(join(OUT, "geo3-terrain.png"), renderIsland({ plots: [] }, { layout: "landscape" }).png);
if (only === "all" || only === "portrait") writeFileSync(join(OUT, "geo3-portrait.png"), renderIsland(scene, { layout: "portrait", names }).png);
if (only === "all" || only === "land") writeFileSync(join(OUT, "geo3-land.png"), renderIsland(scene, { layout: "landscape", names }).png);
if (only === "all" || only === "names") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { renderIslandPixels } = require("../../lib/elemental/island/render");
  for (const layout of ["landscape", "portrait"]) {
    const drawn = renderIslandPixels(scene, { layout, names }).plots.filter((p: { name: unknown }) => p.name);
    const cut = drawn.filter((p: { name: { lines: string[] } }) => p.name.lines[0].endsWith("…"));
    console.log(layout, "names uncut", drawn.length - cut.length, "/", drawn.length, cut.map((p: { name: { lines: string[] } }) => p.name.lines[0]).join(" | "));
  }
}
const t1 = performance.now();
void (async () => {
  if (only === "all" || only === "elements") {
    const c = country();
    const img = await loadImage(renderIsland({ plots: [] }, { layout: "landscape" }).png);
    const L = elementalLayout("landscape");
    const cv = createCanvas(L.width, L.height);
    const ctx = cv.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const col: Record<SectorElement, string> = { water: "#1e90ff", earth: "#8b5a2b", air: "#f2f2f2", fire: "#ff3b1f", aether: "#a070ff" };
    // Live plots (the real team counts) filled; free plots as an outline.
    const live = new Set(plots.map((p) => p.slot));
    c.spots.forEach((s, i) => {
      const e = sectorOf(i + 1)!;
      const x = (COUNTRY_PCX + s.x - 1) * 16, y = (COUNTRY_PCY + s.y - 2) * 16;
      ctx.lineWidth = 2;
      if (live.has(i + 1)) { ctx.fillStyle = col[e]; ctx.strokeStyle = "#000"; ctx.fillRect(x + 14, y + 14, 36, 36); ctx.strokeRect(x + 14, y + 14, 36, 36); }
      else { ctx.strokeStyle = col[e]; ctx.strokeRect(x + 22, y + 22, 20, 20); }
    });
    ctx.font = "bold 22px sans-serif";
    let lx = 20;
    for (const e of SECTOR_ORDER) { ctx.fillStyle = col[e]; ctx.fillRect(lx, L.height - 36, 22, 22); ctx.strokeRect(lx, L.height - 36, 22, 22); ctx.fillStyle = "#fff"; ctx.fillText(e, lx + 28, L.height - 16); lx += 140; }
    writeFileSync(join(OUT, "geo3-elements.png"), cv.toBuffer("image/png"));
  }
  if (only === "all" || only === "web") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { renderWebIslandGif } = require("../../bot/src/elemental/webIsland");
    const w0 = performance.now();
    const r = renderWebIslandGif(scene, { layout: "landscape", campfire: 6, visitors: 4 });
    const w1 = performance.now();
    writeFileSync(join(OUT, "geo3-web.gif"), r.gif);
    await sharp(r.gif, { pages: 1 }).png().toFile(join(OUT, "geo3-web.png"));
    console.log("web gif ms", Math.round(w1 - w0), "bytes", r.gif.length);
  }
  console.log("png ms", Math.round(t1 - t0), JSON.stringify(country().stats));
})();
