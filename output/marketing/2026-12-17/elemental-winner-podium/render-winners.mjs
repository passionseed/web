// Elemental winner posters, 1080x1350.
// usage: PLAYWRIGHT=<path to playwright/index.mjs> node render-winners.mjs <poster> <variants...>
//   posts            two numbered carousels with separate covers and review sheets
//   carousel         earlier combined carousel
//   element-winners  standalone poster for the five element prizes (PNG)
//   top3             the new overall winner poster (PNG)
//   pod A            the podium top 3 (the version Angpao was iterating on)
//   re A B C D       four redesigns of the top 3 poster, plus re-sheet.jpg
//   elements A       the five element winners, one band each
//   air5 A           Air top 5
// This repo doesn't depend on Playwright; point PLAYWRIGHT at any install of it.
import { awards, elementWinners, prizeSlide } from "./awards.mjs";
import { prizes } from "./prizes.mjs";
import { tmpdir } from "node:os";
import { pathToFileURL, fileURLToPath } from "url"; import fs from "fs"; import path from "path";
const pw = await import(process.env.PLAYWRIGHT || "playwright");
const { chromium } = pw.default ?? pw;
const OUT = path.dirname(fileURLToPath(import.meta.url)), SRC = OUT + "/sources", L = SRC + "/logos";
const FONTS = SRC + "/fonts";
const WEB = path.resolve(OUT, "../../../../public/hackathon/poster/elemental");
const u = (p) => pathToFileURL(p).href;
const EL = { fire: ["FIRE", "ไฟ", "#ec6424"], earth: ["EARTH", "ดิน", "#c9b452"], air: ["AIR", "ลม", "#d8d3ca"], water: ["WATER", "น้ำ", "#9cc23a"], aether: ["AETHER", "อีเธอร์", "#9d7bff"] };
const DATA = {
  top3: prizes.slice(0, 3).map(({ team, project }, i) => ({
    n: i + 1, team, proj: project, el: i === 0 ? "air" : "aether",
  })),
};
const notch = (n) => `polygon(${n}px 0,calc(100% - ${n}px) 0,calc(100% - ${n}px) ${n}px,100% ${n}px,100% calc(100% - ${n}px),calc(100% - ${n}px) calc(100% - ${n}px),calc(100% - ${n}px) 100%,${n}px 100%,${n}px calc(100% - ${n}px),0 calc(100% - ${n}px),0 ${n}px,${n}px ${n}px)`;
const TROPHY = ["..YYYYYYYYYY..", "YYYWYYYYYYYYYY", "Y.YWYYYYYYYY.Y", "Y.YWYYYYYYYY.Y", "YYYWYYYYYYYYYY", "..YYWYYYYYYY..", "...YYYYYYYY...", "....YYYYYY....", "......YY......", "......YY......", "....YYYYYY....", "...DDDDDDDD...", "...DDDDDDDD..."];
const trophy = (cell, c = { Y: "#ffd067", W: "#fff4dc", D: "#c9973a" }) => `<svg width="${14 * cell}" height="${13 * cell}" viewBox="0 0 14 13" shape-rendering="crispEdges">${TROPHY.flatMap((r, y) => [...r].map((ch, x) => c[ch] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${c[ch]}"/>` : "")).join("")}</svg>`;
const tag = (el) => `<span class="tag mono"><i style="background:${EL[el][2]}"></i><b style="color:${EL[el][2]}">${EL[el][0]}</b> ${EL[el][1]}</span>`;
const base = (bg, ink) => `
@font-face{font-family:Trirong;font-weight:200;src:url(${u(FONTS + "/Trirong-ExtraLight.ttf")})}
@font-face{font-family:Trirong;font-weight:400;src:url(${u(FONTS + "/Trirong-Regular.ttf")})}
@font-face{font-family:Trirong;font-weight:500;src:url(${u(FONTS + "/Trirong-Medium.ttf")})}
@font-face{font-family:Trirong;font-weight:600;src:url(${u(FONTS + "/Trirong-SemiBold.ttf")})}
@font-face{font-family:Trirong;font-weight:300;font-style:italic;src:url(${u(FONTS + "/Trirong-LightItalic.ttf")})}
@font-face{font-family:SpaceMono;src:url(${u(FONTS + "/SpaceMono-Regular.ttf")})}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1350px;overflow:hidden}
body{font-family:Trirong,serif;position:relative;color:${ink};background:#111}
.mono{font-family:SpaceMono,Trirong,monospace;letter-spacing:.14em;text-transform:uppercase}
.bg{position:absolute;inset:0;background:${bg}}
.grain{position:absolute;inset:0;opacity:.18;mix-blend-mode:overlay;pointer-events:none;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
.lock{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:22px}
.lock img{display:block}.lock span{font-family:SpaceMono;font-size:18px;opacity:.7}
.title{position:absolute;left:58px;top:132px}.title img{display:block;height:98px}.title img+img{margin-top:4px;height:103px}
.tag{font-size:17px;color:#f3efe6;display:inline-flex;align-items:center;gap:9px;white-space:nowrap}
.tag i{width:13px;height:13px;display:inline-block}.tag b{font-weight:400}
.dark{background:rgba(15,15,13,.8);color:#f3efe6}
.y{color:#ffd067}`;
const head = `<div class="lock"><img src="${u(L + "/t-tnd.png")}" style="height:50px"><span>×</span><img src="${u(L + "/t-ps.png")}" style="height:44px"><span>×</span><img src="${u(L + "/csii-logo.png")}" style="height:48px"></div>
<div class="title"><img src="${u(L + "/t-elemental.png")}"><img src="${u(L + "/t-hackathon.png")}"></div>`;
const KEY = `url(${u(WEB + "/plate-key-blue.png")}) center/cover`;
const VALLEY = `url(${u(WEB + "/bg/valley-sergei-gussev-stocksnap.jpg")}) 30% 0%/auto 1720px`;

const BAYER = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
const METAL = { gold: ["#fff1c2","#ffd067","#e3a93a","#a9762a"], silver: ["#f7f7f4","#d5d8db","#a3a8ae","#6d737a"], bronze: ["#f3c9a2","#d99561","#b06c3a","#74441f"] };
// a dithered metal block: light at the top stepping to dark at the bottom, with a bright left edge
const metalBlock = (w, h, m, cell = 12) => { const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), T = METAL[m]; let r = "";
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let t = (y / rows) * 2.6 + (x / cols) * 0.5 + BAYER[y % 4][x % 4] / 16 - 0.35; if (x < 1) t -= 1; if (x > cols - 2) t += .8;
    const i = Math.max(0, Math.min(3, Math.floor(t + .5))); r += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="${T[i]}"/>`; }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="position:absolute;inset:0">${r}</svg>`; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sparkles = (n) => { seed = 7; let r = ""; const C = ["#ffd067", "#fff1c2", "#ffffff", "#e3a93a"];
  for (let i = 0; i < n; i++) { const g = (rnd() + rnd() + rnd()) / 3; const x = Math.round((60 + g * 960) / 8) * 8, y = Math.round((470 + rnd() * 480) / 8) * 8, sz = [8, 8, 12, 16][Math.floor(rnd() * 4)], c = C[Math.floor(rnd() * 4)];
    r += rnd() < .25 ? `<rect x="${x - sz}" y="${y}" width="${sz * 3}" height="${sz}" fill="${c}"/><rect x="${x}" y="${y - sz}" width="${sz}" height="${sz * 3}" fill="${c}"/>` : `<rect x="${x}" y="${y}" width="${sz}" height="${sz}" fill="${c}" opacity="${.55 + rnd() * .45}"/>`; }
  return `<svg width="1080" height="1350" shape-rendering="crispEdges" style="position:absolute;inset:0">${r}</svg>`; };

const CUPS = { 1: { rows: ["...YYYYYYYYYY...","YYYYWWYYYYYYYYYY","Y..YWYYYYYYYY..Y","Y..YWYYDDDYYY..Y","YY.YWYDDDDDYY.YY",".YYYWYYDDDYYYYY.","...YYWYYDYYYY...","....YYYYYYYY....",".....YYYYYY.....","......YYYY......",".......YY.......",".......YY.......","......YYYY......",".....DDDDDD.....","....YYYYYYYY....","...YYWYYYYYYY...","...DDDDDDDDDD..."], c: { Y: "#ffd067", W: "#fff4dc", D: "#c9973a" }, cell: 13 },
  2: { rows: ["..YYYYYYYY..","YYYWYYYYYYYY","Y.YWYYYYYY.Y","Y.YWYYYYYY.Y",".YYYWYYYYYY.","...YYYYYY...","....YYYY....",".....YY.....",".....YY.....","...YYYYYY...","..DDDDDDDD.."], c: { Y: "#dfe2e5", W: "#ffffff", D: "#9aa0a6" }, cell: 11 },
  3: { rows: [".YYYYYYYY.",".YWYYYYYY.",".YWYYYYYY.","..YWYYYY..","...YYYY...","....YY....","....YY....","..YYYYYY..","..DDDDDD.."], c: { Y: "#dc9463", W: "#f3c9a2", D: "#a5633a" }, cell: 11 } };
const cup = (n) => { const g = CUPS[n], w = g.rows[0].length, h = g.rows.length;
  const sp = n === 1 ? [[-3, 2, "#fff4dc"], [18, 0, "#ffd067"], [19, 7, "#fff4dc"], [-2, 9, "#ffd067"]].map(([x, y, c]) => `<rect x="${x - 1}" y="${y}" width="3" height="1" fill="${c}"/><rect x="${x}" y="${y - 1}" width="1" height="3" fill="${c}"/>`).join("") : "";
  const pad = n === 1 ? 5 : 0;
  return `<svg width="${(w + pad * 2) * g.cell}" height="${(h + (n === 1 ? 1 : 0)) * g.cell}" viewBox="${-pad} ${n === 1 ? -1 : 0} ${w + pad * 2} ${h + (n === 1 ? 1 : 0)}" shape-rendering="crispEdges" style="display:block;margin:0 auto">${g.rows.flatMap((r, y) => [...r].map((ch, x) => g.c[ch] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${g.c[ch]}"/>` : "")).join("")}${sp}</svg>`; };
const B2 = SRC + "/";
const BGS = { A: ["e220.jpg", "center", 0] };
const podium = (k) => { const [a, b, c] = DATA.top3; const [file, pos, light] = BGS[k]; const bgc = `url(${u(B2 + file)}) ${pos}/cover`;
  const W = { 1: 400, 2: 316, 3: 316 }, H = { 1: 400, 2: 290, 3: 215 }, NC = { 1: "#ffd067", 2: "#dfe2e5", 3: "#dc9463" };
  const col = (t) => { const big = t.n === 1; return `<div class="pc" style="width:${W[t.n]}px">
    <div class="tro">${cup(t.n)}</div>
    <div class="who"><div class="rk mono" style="color:${NC[t.n]}">${big ? "[ 1st ]" : t.n === 2 ? "[ 2nd ]" : "[ 3rd ]"}</div><div class="nm" style="font-size:${big ? 76 : 44}px;color:${NC[t.n]}">${t.team}</div><div class="pj" style="font-size:${big ? 36 : 26}px">${t.proj}</div></div>
    <div class="cap" style="background:${NC[t.n]}"></div>
    <div class="blk" style="height:${H[t.n]}px"><div class="no" style="font-size:${big ? 290 : 180}px;color:${NC[t.n]}">${t.n}</div></div></div>`; };
  return `<style>${base(bgc, light ? "#f3efe6" : "#1d211f")}
    ${light ? ".lock img{filter:brightness(0) invert(1)}.lock img:nth-child(3){filter:none}.title img{filter:brightness(0) invert(.95)}" : ""}
    .ttl{position:absolute;left:64px;top:372px;font-size:74px;font-weight:600;line-height:1}
    .ttl small{font-family:SpaceMono;font-size:18px;letter-spacing:.14em;margin-left:16px;font-weight:400;vertical-align:middle}
    .pod{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:center;gap:10px;align-items:flex-end}
    .pc{display:flex;flex-direction:column;align-items:stretch}
    .tro{text-align:center;margin-bottom:14px}
    .who{background:rgba(15,15,13,.84);color:#f3efe6;padding:16px 10px 18px;text-align:center}
    .who .rk{font-size:15px;margin-bottom:4px}
    .who .nm{font-weight:600;line-height:1.1;white-space:nowrap}.who .pj{font-weight:500;margin-top:4px}
    .cap{height:14px}
    .blk{background:rgba(15,15,13,.84);display:flex;align-items:center;justify-content:center}
    .no{font-weight:600;line-height:.9;margin-top:-14px}
  </style><div class="bg"></div>${head}
  <div class="ttl">Winner</div><div class="mono" style="position:absolute;right:22px;top:20px;font-size:10px;opacity:.6">Photo: Chmee2 · CC BY 3.0</div>
  <div class="pod">${col(b)}${col(a)}${col(c)}</div><div class="grain"></div>`; };

const ELW = [
  { el: "earth", team: "เอาจริงจนปวดตด", proj: "Soilma Din", y: .70 },
  { el: "fire", team: "RAI-SHARE", proj: "ไร่แชร์", y: .63 },
  { el: "water", team: "มานอนอ้วน", proj: "Water_Track", y: .80, flip: true },
  { el: "air", team: "Compul", proj: "ห้องหายใจ", y: .62 },
  { el: "aether", team: "ลือวิแสด", proj: "ลุงชัวร์ เช็กข่าว", y: .42 },
];
const goldCup = (cell, c = CUPS[1].c) => { const g = CUPS[2], w = g.rows[0].length, h = g.rows.length; return `<svg width="${w * cell}" height="${h * cell}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="display:block;flex:none">${g.rows.flatMap((r, y) => [...r].map((ch, x) => c[ch] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${c[ch]}"/>` : "")).join("")}</svg>`; };
const elements = () => { const HH = 372, BH = (1350 - HH) / 5;
  const band = (w, i) => { const [en, th, col] = EL[w.el]; const top = HH + i * BH, by = -(w.y * 900 - BH / 2);
    return `<div class="band" style="top:${top}px;height:${BH - 4}px"><div class="art" style="background:url(${u(SRC + "/plate-" + w.el + ".jpg")}) 0 ${Math.max(-900 + BH, Math.min(0, by))}px/720px 900px;${w.flip ? "transform:scaleX(-1)" : ""}"></div>
      <div class="plq"><div>${goldCup(7)}</div><div><div class="mono lab" style="color:${col}">[ ${en} · <span style="letter-spacing:0;font-family:Trirong;font-weight:600;font-size:19px">${th}</span> ]</div><div class="nm">${w.team}</div><div class="pj">${w.proj}</div></div></div></div>`; };
  return `<style>${base(`url(${u(B2 + "e220.jpg")}) center top/auto 1350px`, "#1d211f")}
    .bg{height:${HH}px;bottom:auto}
    .ttl{position:absolute;right:64px;top:214px;font-size:112px;font-weight:600;line-height:1;text-align:right}
    .sub{position:absolute;right:68px;top:186px;font-size:16px}
    .band{position:absolute;left:0;right:0;overflow:hidden;background:#111}
    .art{position:absolute;left:360px;right:0;top:0;bottom:0}
    .plq{position:absolute;left:0;top:0;bottom:0;width:700px;background:linear-gradient(90deg,#111 0 52%,rgba(17,17,17,.75) 72%,rgba(17,17,17,0));color:#f3efe6;display:flex;align-items:center;gap:26px;padding:0 0 0 56px}
    .lab{font-size:15px}
    .nm{font-size:62px;font-weight:600;line-height:1.12;white-space:nowrap;color:#ffd067}
    .pj{font-size:28px;font-weight:500;margin-top:2px}
  </style><div class="bg"></div>${head}
  <div class="sub mono">[ Each element ]</div><div class="ttl">Winner</div><div class="mono" style="position:absolute;right:22px;top:20px;font-size:10px;opacity:.6">Photo: Chmee2 · CC BY 3.0</div>
  ${ELW.map(band).join("")}<div class="grain"></div>`; };

const AIR5 = [
  { n: 1, team: "Primadon", proj: "แต้มสู้ฝุ่น", y: .56 },
  { n: 2, team: "ไปกันต่อ", proj: "LomPad", y: .82, flip: true },
  { n: 3, team: "Compul", proj: "ห้องหายใจ", y: .50, flip: true },
  { n: 4, team: "ทีม บ้านเด็กดอย จำกัด มหาชน", proj: "Aria BKK", y: .78 },
  { n: 5, team: "ทุงซาฮูรา ซาฮูรา ซาซาซิก เซเว่น", proj: "ปอดภัย", y: .60 },
];
const rankCup = (n, cell) => { const g = CUPS[n], w = g.rows[0].length, h = g.rows.length; return `<svg width="${w * cell}" height="${h * cell}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" style="display:block;margin:0 auto">${g.rows.flatMap((r, y) => [...r].map((ch, x) => g.c[ch] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${g.c[ch]}"/>` : "")).join("")}</svg>`; };
const air5 = () => { const HH = 372, BH = (1350 - HH) / 5, NC = { 1: "#ffd067", 2: "#dfe2e5", 3: "#dc9463", 4: "#f3efe6", 5: "#f3efe6" };
  const band = (w, i) => { const top = HH + i * BH, by = -(w.y * 900 - BH / 2), long = [...w.team].length > 16;
    return `<div class="band" style="top:${top}px;height:${BH - 4}px"><div class="art" style="background:url(${u(SRC + "/plate-air.jpg")}) 0 ${Math.max(-900 + BH, Math.min(0, by))}px/720px 900px;${w.flip ? "transform:scaleX(-1)" : ""}"></div>
      <div class="plq"><div class="no" style="color:${NC[w.n]}">${w.n}</div><div class="cupc">${w.n <= 3 ? rankCup(w.n, w.n === 1 ? 5 : 6) : ""}</div><div><div class="nm" style="color:${NC[w.n]};font-size:${long ? 40 : 62}px">${w.team}</div><div class="pj">${w.proj}</div></div></div></div>`; };
  return `<style>${base(`url(${u(B2 + "e220.jpg")}) center top/auto 1350px`, "#1d211f")}
    .bg{height:${HH}px;bottom:auto}
    .ttl{position:absolute;right:64px;top:214px;font-size:112px;font-weight:600;line-height:1;text-align:right}
    .sub{position:absolute;right:68px;top:186px;font-size:16px}
    .band{position:absolute;left:0;right:0;overflow:hidden;background:#111}
    .art{position:absolute;left:360px;right:0;top:0;bottom:0}
    .plq{position:absolute;left:0;top:0;bottom:0;width:760px;background:linear-gradient(90deg,#111 0 56%,rgba(17,17,17,.78) 76%,rgba(17,17,17,0));color:#f3efe6;display:flex;align-items:center;gap:22px;padding:0 0 0 52px}
    .no{font-size:130px;font-weight:600;line-height:.9;width:78px;text-align:center;flex:none;margin-top:-12px}
    .cupc{width:86px;flex:none}
    .nm{font-weight:600;line-height:1.14;white-space:nowrap}
    .pj{font-size:28px;font-weight:500;margin-top:2px}
  </style><div class="bg"></div>${head}
  <div class="sub mono">[ Air · Top 5 ]</div><div class="ttl">Winner</div><div class="mono" style="position:absolute;right:22px;top:20px;font-size:10px;opacity:.6">Photo: Chmee2 · CC BY 3.0</div>
  ${AIR5.map(band).join("")}<div class="grain"></div>`; };

const NCOL = { 1: "#ffd067", 2: "#dfe2e5", 3: "#dc9463" };
const CREDIT = `<div class="mono" style="position:absolute;right:22px;top:20px;font-size:10px;opacity:.6">Photo: Chmee2 · CC BY 3.0</div>`;
const PH = `url(${u(SRC + "/e220.jpg")})`;
const R = {
  // A: the champion is the picture. No boxes; 2nd and 3rd sit in the dark pixel-edged foot.
  A() { const [a, b, c] = DATA.top3; return `<style>${base(`${PH} center/cover`, "#1d211f")}
    .w{position:absolute;left:64px;top:372px;font-size:74px;font-weight:600;line-height:1}
    .cupw{position:absolute;left:0;right:0;top:470px}
    .n1{position:absolute;left:0;right:0;top:752px;text-align:center;color:#ffd067;font-size:176px;font-weight:600;line-height:1;letter-spacing:-.01em}
    .p1{position:absolute;left:0;right:0;top:940px;text-align:center;color:#f3efe6;font-size:46px;font-weight:500}
    .foot{position:absolute;left:0;right:0;bottom:0;height:262px;background:rgba(15,15,13,.8);color:#f3efe6;display:grid;grid-template-columns:1fr 1fr}
    .foot:before{content:"";position:absolute;left:0;right:0;top:-16px;height:16px;background:repeating-linear-gradient(90deg,rgba(15,15,13,.8) 0 32px,transparent 32px 64px)}
    .f{display:flex;align-items:center;gap:22px;padding:0 0 0 56px}
    .f .no{font-size:120px;font-weight:600;line-height:.9;margin-top:-10px}
    .f .nm{font-size:46px;font-weight:600;line-height:1.1;white-space:nowrap}.f .pj{font-size:26px;margin-top:2px}
  </style><div class="bg"></div>${head}${CREDIT}<div class="w">Winner</div>
  <div class="cupw">${cup(1).replace('width="338"', 'width="338"')}</div>
  <div class="n1">${a.team}</div><div class="p1">${a.proj}</div>
  <div class="foot">${[b, c].map(t => `<div class="f"><div class="no" style="color:${NCOL[t.n]}">${t.n}</div><div>${rankCup(t.n, 6)}</div><div><div class="nm" style="color:${NCOL[t.n]}">${t.team}</div><div class="pj">${t.proj}</div></div></div>`).join("")}</div>
  <div class="grain"></div>`; },
  // B: three bands like the element winners poster, the first one tallest.
  B() { const HH = 372, HS = [430, 286, 262]; let top = HH;
    const band = (t, i) => { const h = HS[i], y = top; top += h; const big = i === 0;
      return `<div class="band" style="top:${y}px;height:${h - 4}px"><div class="art" style="background:${PH} ${[60, 20, 90][i]}% ${[62, 78, 96][i]}%/auto ${big ? 900 : 760}px"></div>
        <div class="plq"><div class="no" style="color:${NCOL[t.n]};font-size:${big ? 250 : 150}px;width:${big ? 150 : 92}px">${t.n}</div><div style="width:${big ? 208 : 132}px;flex:none">${rankCup(t.n, big ? 13 : 11)}</div><div><div class="nm" style="color:${NCOL[t.n]};font-size:${big ? 96 : 58}px">${t.team}</div><div class="pj" style="font-size:${big ? 40 : 28}px">${t.proj}</div></div></div></div>`; };
    return `<style>${base(`${PH} center top/auto 1350px`, "#1d211f")}
    .bg{height:${HH}px;bottom:auto}
    .w{position:absolute;right:64px;top:214px;font-size:112px;font-weight:600;line-height:1}
    .band{position:absolute;left:0;right:0;overflow:hidden;background:#111}.art{position:absolute;inset:0}
    .plq{position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,15,13,.88) 0 58%,rgba(15,15,13,.35));color:#f3efe6;display:flex;align-items:center;gap:26px;padding-left:48px}
    .no{font-weight:600;line-height:.9;text-align:center;flex:none;margin-top:-14px}
    .nm{font-weight:600;line-height:1.12;white-space:nowrap}.pj{font-weight:500;margin-top:2px}
  </style><div class="bg"></div>${head}${CREDIT}<div class="w">Winner</div>${DATA.top3.map(band).join("")}<div class="grain"></div>`; },
  // C: three pennants hanging from one line, the champion's the longest.
  C() { const [a, b, c] = DATA.top3; const L = { 1: 800, 2: 640, 3: 560 }, Wd = { 1: 380, 2: 310, 3: 310 };
    const pen = (t) => { const big = t.n === 1, w = Wd[t.n], h = L[t.n]; return `<div class="pen" style="width:${w}px;height:${h}px;clip-path:polygon(0 0,100% 0,100% calc(100% - 72px),75% calc(100% - 72px),75% calc(100% - 36px),62% calc(100% - 36px),62% 100%,38% 100%,38% calc(100% - 36px),25% calc(100% - 36px),25% calc(100% - 72px),0 calc(100% - 72px))">
      <div class="bar" style="background:${NCOL[t.n]}"></div><div style="margin-top:${big ? 34 : 30}px">${big ? cup(1) : rankCup(t.n, 11)}</div>
      <div class="no" style="color:${NCOL[t.n]};font-size:${big ? 210 : 150}px">${t.n}</div>
      <div class="nm" style="color:${NCOL[t.n]};font-size:${big ? 72 : 42}px">${t.team}</div><div class="pj" style="font-size:${big ? 34 : 25}px">${t.proj}</div></div>`; };
    return `<style>${base(`${PH} center/cover`, "#1d211f")}
    .w{position:absolute;left:64px;top:372px;font-size:74px;font-weight:600;line-height:1}
    .row{position:absolute;left:0;right:0;top:476px;display:flex;justify-content:center;gap:14px;align-items:flex-start}
    .pen{background:rgba(15,15,13,.84);color:#f3efe6;text-align:center;overflow:hidden}
    .bar{height:14px}.no{font-weight:600;line-height:1;margin-top:6px}
    .nm{font-weight:600;line-height:1.1;white-space:nowrap;margin-top:4px}.pj{font-weight:500;margin-top:4px}
  </style><div class="bg"></div>${head}${CREDIT}<div class="w">Winner</div><div class="row">${pen(b)}${pen(a)}${pen(c)}</div><div class="grain"></div>`; },
  // D: type only, straight on the photo. Ink on the bright cloud, cream on the dark hills.
  D() { const [a, b, c] = DATA.top3; return `<style>${base(`${PH} center/cover`, "#1d211f")}
    .w{position:absolute;right:64px;top:214px;font-size:112px;font-weight:600;line-height:1}
    .c1{position:absolute;left:64px;top:404px;display:flex;align-items:center;gap:30px}
    .c1 .no{font-size:330px;font-weight:600;line-height:.8;color:#1d211f}
    .n1{position:absolute;left:58px;top:700px;font-size:190px;font-weight:600;line-height:1;color:#ffd067;letter-spacing:-.01em}
    .p1{position:absolute;left:66px;top:900px;font-size:48px;font-weight:500;color:#f3efe6}
    .two{position:absolute;left:64px;right:64px;top:1030px;display:grid;grid-template-columns:1fr 1fr;gap:40px;color:#f3efe6}
    .rk{border-top:6px solid;padding-top:18px;display:flex;gap:14px;align-items:center}
    .rk .no{font-size:130px;font-weight:600;line-height:.85;margin-top:-8px}
    .rk .nm{font-size:42px;font-weight:600;line-height:1.1;white-space:nowrap}.rk .pj{font-size:28px;margin-top:2px}
  </style><div class="bg"></div>${head}${CREDIT}<div class="w">Winner</div>
  <div class="c1"><div class="no">1</div><div>${cup(1)}</div></div>
  <div class="n1">${a.team}</div><div class="p1">${a.proj}</div>
  <div class="two">${[b, c].map(t => `<div class="rk" style="border-color:${NCOL[t.n]}"><div class="no" style="color:${NCOL[t.n]}">${t.n}</div><div><div class="nm" style="color:${NCOL[t.n]}">${t.team}</div><div class="pj">${t.proj}</div></div><div style="margin-left:auto">${rankCup(t.n, 6)}</div></div>`).join("")}</div>
  <div class="grain"></div>`; },
};
const P = {
  re: R,
  air5: { A: air5 },
  elements: { A: elements },
  pod: Object.fromEntries('ABCDEFGHIJ'.split('').map(k => [k, () => podium(k)])),
  top3: {
    // A: champion spotlight on the main poster's plate
    A() { const [a, b, c] = DATA.top3; return `<style>${base(KEY, "#1d211f")}
      .champ{position:absolute;left:40px;right:40px;top:400px;height:514px;clip-path:${notch(16)};padding:34px 52px;text-align:center}
      .champ .k{font-size:20px;color:#ffd067}
      .champ .tr{margin:16px auto 0}
      .champ .nm{font-size:150px;font-weight:600;line-height:1;color:#ffd067;margin-top:6px}
      .champ .pj{font-size:40px;font-weight:500;margin-top:14px}
      .two{position:absolute;left:40px;right:40px;top:934px;display:grid;grid-template-columns:1fr 1fr;gap:24px}
      .rk{clip-path:${notch(12)};padding:30px 34px 32px;height:330px}
      .rk .no{font-size:110px;font-weight:200;line-height:.9;color:#ffd067}
      .rk .k{font-size:16px;opacity:.8;margin-left:14px}
      .rk .nm{font-size:58px;font-weight:600;line-height:1.1;margin-top:14px;white-space:nowrap}
      .rk .pj{font-size:28px;margin:4px 0 12px}
    </style><div class="bg"></div>${head}
    <div class="champ dark"><div class="k mono">[ Winner · ผู้ชนะอันดับ 1 ]</div><div class="tr">${trophy(11)}</div><div class="nm">${a.team}</div><div class="pj">${a.proj}</div><div style="margin-top:14px">${tag(a.el)}</div></div>
    <div class="two">${[b, c].map(t => `<div class="rk dark"><span class="no">${t.n}</span><span class="k mono">อันดับ ${t.n}</span><div class="nm">${t.team}</div><div class="pj">${t.proj}</div>${tag(t.el)}</div>`).join("")}</div>
    <div class="grain"></div>`; },
    // B: pixel podium on the main poster's plate
    B() { const [a, b, c] = DATA.top3; const col = (t, h, big) => `<div class="pc"><div class="who"><div class="nm" style="font-size:${big ? 66 : 40}px">${t.team}</div><div class="pj" style="font-size:${big ? 34 : 25}px">${t.proj}</div><div style="margin-top:8px">${tag(t.el)}</div></div>
        <div class="blk dark" style="height:${h}px">${big ? `<div style="margin-bottom:6px">${trophy(9)}</div>` : ""}<div class="no" style="font-size:${big ? 230 : 150}px">${t.n}</div></div></div>`;
      return `<style>${base(KEY, "#1d211f")}
      .ttl{position:absolute;left:64px;top:372px;font-size:74px;font-weight:600;line-height:1}
      .ttl small{font-family:SpaceMono;font-size:18px;letter-spacing:.14em;margin-left:16px;font-weight:400;vertical-align:middle}
      .pod{position:absolute;left:32px;right:32px;bottom:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr);gap:10px;align-items:end}
      .pc{display:flex;flex-direction:column}
      .who{background:rgba(15,15,13,.8);color:#f3efe6;clip-path:${notch(10)};padding:18px 14px 20px;text-align:center;margin-bottom:10px}
      .who .nm{font-weight:600;line-height:1.1;white-space:nowrap;color:#ffd067}.who .pj{font-weight:500;margin-top:4px}
      .blk{display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}
      .blk:before{content:"";position:absolute;left:0;right:0;top:-14px;height:14px;background:repeating-linear-gradient(90deg,rgba(15,15,13,.8) 0 28px,transparent 28px 56px)}
      .no{font-weight:200;line-height:.9;color:#ffd067}
    </style><div class="bg"></div>${head}
    <div class="ttl">ผู้ชนะ<small>WINNERS · TOP 3</small></div>
    <div class="pod">${col(b, 360)}${col(a, 520, true)}${col(c, 270)}</div><div class="grain"></div>`; },
    // C: champion spotlight, bright photo and ink type, dark only as small pieces
    C() { const [a, b, c] = DATA.top3; return `<style>${base(VALLEY, "#1d211f")}
      .k1{position:absolute;left:64px;top:392px;font-size:22px}
      .tr{position:absolute;right:70px;top:140px}
      .nm1{position:absolute;left:58px;top:420px;font-size:196px;font-weight:600;line-height:1.05;letter-spacing:-.01em}
      .pj1{position:absolute;left:64px;top:630px;font-size:50px;font-weight:500;display:flex;align-items:center;gap:22px}
      .chip{background:rgba(15,15,13,.8);clip-path:${notch(6)};padding:7px 14px 8px;display:inline-flex}
      .two{position:absolute;left:64px;right:64px;top:770px;display:grid;grid-template-columns:1fr 1fr;gap:40px}
      .rk{border-top:5px solid #1d211f;padding-top:16px}
      .rk .no{font-size:130px;font-weight:200;line-height:.9}
      .rk .k{font-size:17px;margin-left:14px}
      .rk .nm{font-size:64px;font-weight:600;line-height:1.1;margin-top:8px;white-space:nowrap}
      .rk .pj{font-size:32px;font-weight:500;margin:2px 0 12px}
      .bar{position:absolute;left:0;right:0;bottom:0;height:118px;background:rgba(15,15,13,.74);color:#f3efe6;display:flex;align-items:center;padding:0 64px;font-size:30px}
      .bar:before{content:"";position:absolute;left:0;right:0;top:-16px;height:16px;background:repeating-linear-gradient(90deg,rgba(15,15,13,.74) 0 32px,transparent 32px 64px)}
      .bar .mono{font-size:15px;color:#ffd067;display:block;margin-bottom:2px}
    </style><div class="bg"></div>${head}
    <div class="k1 mono">[ Winner · ผู้ชนะอันดับ 1 ]</div><div class="tr">${trophy(13, { Y: "#1d211f", W: "#1d211f", D: "#1d211f" })}</div>
    <div class="nm1">${a.team}</div><div class="pj1">${a.proj}<span class="chip">${tag(a.el)}</span></div>
    <div class="two">${[b, c].map(t => `<div class="rk"><span class="no">${t.n}</span><span class="k mono">อันดับ ${t.n}</span><div class="nm">${t.team}</div><div class="pj">${t.proj}</div><span class="chip">${tag(t.el)}</span></div>`).join("")}</div>
    <div class="bar"><div><span class="mono">Demo Day</span>เสาร์ 12 ธ.ค. · ตึก CSII จุฬาฯ</div></div>
    <div class="grain"></div>`; },
  },
};

const [poster, ...variants] = process.argv.slice(2);
const isWinnerExport = ["posts", "top3", "carousel", "element-winners"].includes(poster);
if (isWinnerExport ? variants.length : !variants.length || variants.some(v => !Object.hasOwn(P[poster] ?? {}, v))) {
  throw new Error("Expected posts, carousel, top3, element-winners, pod A, re A B C D, elements A or air5 A");
}

const browser = await chromium.launch();
const temp = fs.mkdtempSync(path.join(tmpdir(), "elemental-posters-"));

async function load(page, html) {
  const file = path.join(temp, "poster.html");
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><body>${html}</body>`);
  await page.goto(u(file));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, img => img.decode()));
  });
}

async function render(page, html, name, png = false) {
  await load(page, html);
  const overflow = await page.evaluate(() => {
    const limit = document.querySelector("footer")?.getBoundingClientRect().top ?? innerHeight;
    return [...document.querySelectorAll(".nm,.nm1,.pj,.pj1,.statement,.lines,.prize,.swipe,.gallery")].filter(el => {
      const box = el.getBoundingClientRect();
      return el.scrollWidth > el.clientWidth + 1 || box.left < 0 ||
        box.right > innerWidth || box.bottom > limit;
    }).map(el => el.textContent);
  });
  if (overflow.length && png) throw new Error(`Text outside poster: ${overflow.join(", ")}`);
  if (overflow.length) console.warn(name, "overflow:", overflow);
  const options = png ? { type: "png" } : { type: "jpeg", quality: 90 };
  await page.screenshot({ path: path.join(OUT, name), ...options });
}

async function loadElementIcon() {
  const { tsImport } = await import("tsx/esm/api");
  const { ElementIcon } = await tsImport("../../../../components/hackathon/poster/elemental/element-icons.tsx", import.meta.url);
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  return (element, size) => renderToStaticMarkup(createElement(ElementIcon, { element, size, id: element }));
}

const overallPrizes = prizes.slice(0, 3);
const elementsInOrder = ["fire", "water", "air", "earth", "aether"].map(
  key => prizes.find(prize => prize.key === key),
);

async function carousel(page, frame, folder, cover, projects) {
  const iconFor = await loadElementIcon();
  const files = [cover];
  await page.setViewportSize({ width: 1080, height: 1350 });
  fs.mkdirSync(path.join(OUT, folder), { recursive: true });
  for (const [index, prize] of projects.entries()) {
    const icon = overallPrizes.includes(prize) ? null : iconFor(prize.key, 108);
    const file = `${folder}/0${index + 2}-${prize.key}.png`;
    const html = await prizeSlide(frame, prize, index, projects.length, icon);
    await render(page, html, file, true);
    files.push(file);
  }
  const columns = files.length === 4 ? 4 : 3;
  const rows = Math.ceil(files.length / columns);
  await page.setViewportSize({ width: columns * 372 + 18, height: rows * 462 + 18 });
  await load(page, `<style>body{margin:0;display:grid;grid-template-columns:repeat(${columns},360px);gap:12px;padding:15px;background:#272720}</style>` +
    files.map(file => `<img width="360" src="${u(path.join(OUT, file))}">`).join(""));
  await page.screenshot({ path: path.join(OUT, folder + ".jpg"), type: "jpeg", quality: 94 });
}

async function sheet(page) {
  const width = 600 * variants.length;
  await page.setViewportSize({ width, height: 860 });
  const items = variants.map(v => `<div style="flex:1;text-align:center">
    <div style="font-size:40px;font-weight:700;margin-bottom:12px">${v}</div>
    <img src="${u(`${OUT}/${poster}-${v}.jpg`)}" style="width:100%;display:block">
  </div>`).join("");
  await load(page, `<style>body{margin:0;background:#e9e6df;font-family:Helvetica;display:flex;
    gap:30px;padding:30px;width:${width}px;height:860px;box-sizing:border-box}</style>${items}`);
  await page.screenshot({ path: `${OUT}/${poster}-sheet.jpg`, type: "jpeg", quality: 88 });
}

try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  if (isWinnerExport) {
    const frame = { base, head, photo: `url(${u(SRC + "/mae-surin.jpg")})` };
    if (poster !== "element-winners") {
      await render(page, awards({ ...frame, teams: DATA.top3 }), "top3.png", true);
    }
    if (poster === "element-winners" || poster === "posts") {
      const cup = goldCup(9, { Y: "#f5b12b", W: "#fff4dc", D: "#a96b0b" });
      const html = elementWinners(frame, elementsInOrder, await loadElementIcon(), cup);
      await render(page, html, "element-winners.png", true);
    }
    if (poster === "posts") {
      for (const [folder, source, projects] of [
        ["posts/01-top-three", "top3.png", overallPrizes],
        ["posts/02-elements", "element-winners.png", elementsInOrder],
      ]) {
        const cover = folder + "/01-cover.png";
        fs.mkdirSync(path.join(OUT, folder), { recursive: true });
        fs.copyFileSync(path.join(OUT, source), path.join(OUT, cover));
        await carousel(page, frame, folder, cover, projects);
      }
    }
    if (poster === "carousel") await carousel(page, frame, "carousel", "top3.png", prizes);
  } else {
    for (const v of variants) {
      await render(page, P[poster][v](), `${poster}-${v}.jpg`);
    }
    await sheet(page);
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
  await browser.close();
}
