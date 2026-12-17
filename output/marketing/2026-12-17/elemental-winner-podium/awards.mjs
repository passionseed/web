// Artwork is drawn on a low-resolution grid, then scaled by whole pixels.
// The number is part of each cup so the team only needs one label.
const metals = {
  1: ["#543015", "#9b5018", "#d98a27", "#ffbe39", "#ffdf72", "#fff3ae", "#fffdea"],
  2: ["#25324c", "#475879", "#788da4", "#aebfd1", "#d5e5f0", "#eff8ff", "#ffffff"],
  3: ["#512723", "#873f29", "#bb6340", "#e48b57", "#ffb584", "#ffdab0", "#fff2d1"],
};

function sprite(width, height, scale, art) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"
    width="${width}" height="${height}" viewBox="${-width / 2} 0 ${width} ${height}">${art}</svg>`;
  const src = Buffer.from(svg).toString("base64");
  return `<canvas data-sprite="${src}" width="${width}" height="${height}"
    style="width:${width * scale}px;height:${height * scale}px"></canvas>`;
}

const path = (color, points) => `<path fill="${color}" d="${points}"/>`;
const pair = (art) => art + `<g transform="scale(-1 1)">${art}</g>`;

function ribbons() {
  // Each tail folds back over itself, then threads through a handle.
  return pair(
    path("#13295e", "M-85 3 Q-64 4 -54 15 L-46 25 L-58 31 Q-69 20 -85 21Z") +
      path("#24489f", "M-85 3 Q-64 4 -54 15 L-56 29 Q-69 18 -85 20Z") +
      path("#4276df", "M-85 3 Q-64 4 -54 15 L-56 27 Q-69 14 -85 18Z") +
      path("#659dfa", "M-85 3 Q-64 4 -54 15 L-55 22 Q-69 9 -85 11Z") +
      path("#bddfff", "M-85 3 Q-64 4 -54 15 L-54 17 Q-66 6 -85 5Z") +
      path("#112558", "M-58 31 L-55 16 L-44 25Z") +
      path("#284797", "M-58 29 L-55 16 L-52 24Z") +
      path("#0c2159", "M-55 15 Q-41 8 -33 14 L-33 27 L-47 28Z") +
      path("#21479e", "M-54 15 Q-43 10 -33 14 L-33 23 L-48 26Z") +
      path("#162e67", "M-55 15 Q-45 22 -33 13 L-32 28 Q-43 37 -50 30Z") +
      path("#3c70d9", "M-55 15 Q-45 22 -33 13 L-32 27 Q-43 36 -50 29Z") +
      path("#619af7", "M-55 15 Q-45 22 -33 13 L-33 21 Q-47 30 -53 21Z") +
      path("#b9deff", "M-55 15 Q-45 22 -33 13 L-33 15 Q-47 24 -55 16Z") +
      path("#224aa6", "M-51 27 Q-45 33 -33 23 L-32 27 Q-43 36 -50 29Z"),
  );
}

function champion() {
  const [ink, deep, shade, gold, mid, light, shine] = metals[1];
  const handle =
    path(ink, "M-20 9 H-33 L-36 12 V19 Q-35 31 -13 36 V31 Q-31 25 -31 16 V14 H-20Z") +
    path(shade, "M-20 8 H-33 L-36 11 V18 Q-35 30 -13 35 V31 Q-31 25 -31 16 V14 H-20Z") +
    path(mid, "M-20 8 H-33 L-36 11 V18 Q-35 29 -15 34 L-17 32 Q-34 26 -33 15 L-31 12 H-20Z") +
    path(shine, "M-22 8 H-33 L-36 11 V17 H-35 V12 L-32 9 H-22Z") +
    path(light, "M-35 21 L-27 27 L-25 30 L-31 26Z") +
    path(deep, "M-29 13 H-20 V17 H-24 V15 H-29Z");
  const body =
    path(
      ink,
      "M-22 6 H22 Q22 34 5 39 V42 H4 V47 L7 51 H11 L13 54 H15 V61 H-15 V54 H-13 L-11 51 H-7 L-4 47 V42 H-5 V39 Q-22 34 -22 6Z",
    ) +
    path(shade, "M-21 6 H21 Q21 34 4 38 H-4 Q-21 34 -21 6Z") +
    path(gold, "M-20 6 H16 Q17 30 2 38 H-4 Q-20 34 -20 6Z") +
    path(mid, "M-19 6 H11 Q10 33 1 37 H-5 Q-19 30 -19 6Z") +
    path(light, "M-18 6 H-10 Q-10 28 -5 36 Q-18 26 -18 6Z") +
    path(shine, "M-17 12 H-14 L-13 22 H-15Z M-14 24 H-12 L-10 28 H-12Z") +
    path(deep, "M19 10 H21 Q20 32 5 38 Q17 31 19 10Z") +
    path(light, "M-21 9 H-20 Q-19 31 -4 38 Q-21 32 -21 9Z M16 11 H18 L17 18 H15Z") +
    path(shade, "M-21 7 H21 V11 H-21Z") +
    path(deep, "M-21 7 H21 V9 H-21Z") +
    path(ink, "M-24 3 H24 V8 H-24Z") +
    path(gold, "M-24 3 H24 V7 H-24Z") +
    path(mid, "M-24 3 H10 V6 H-24Z") +
    path(light, "M-24 3 H24 V4 H-24Z M-18 4 H-10 V7 H-18Z M17 4 H20 V6 H17Z") +
    path(shine, "M-20 3 H-13 V6 H-20Z") +
    path(ink, "M-7 38 H7 V41 H-7Z M-10 50 H10 V54 H-10Z") +
    path(gold, "M-6 38 H6 V40 H-6Z M-3 41 H3 V47 L7 51 H-7 L-3 47Z") +
    path(light, "M-6 38 H1 V40 H-6Z M-3 41 H-1 V48 L-4 51 H-6 L-3 47Z") +
    path(shade, "M1 41 H3 V47 L7 51 H3 L1 48Z") +
    path(mid, "M-10 51 H10 V53 H-10Z M-14 54 H14 V60 H-14Z") +
    path(deep, "M-13 55 H13 V59 H-13Z") +
    path(gold, "M-12 55 H12 V58 H-12Z") +
    path(mid, "M-12 55 H6 V58 H-12Z") +
    path(light, "M-10 55 H-6 V58 H-10Z") +
    path(shade, "M6 51 H10 V53 H6Z M9 54 H14 V55 H9Z M3 59 H14 V60 H3Z") +
    path(shine, "M-10 51 H-6 V53 H-10Z M-14 54 H-10 V55 H-14Z");
  const crest =
    path(light, "M-4 18 L2 15 H3 V27 H6 V29 H-5 V27 H-1 V19 L-4 20Z") +
    path(deep, "M-5 17 L1 14 H2 V26 H5 V28 H-5 V26 H-2 V18 L-5 19Z");
  const laurel = pair(
    path(gold, "M-18 57 Q-37 54 -42 35 Q-35 52 -18 55Z") +
      path(
        mid,
        "M-40 40 Q-45 39 -46 34 Q-41 35 -40 40 M-38 45 Q-45 44 -49 38 Q-41 38 -38 45 M-33 50 Q-41 51 -46 45 Q-38 44 -33 50 M-27 54 Q-34 57 -41 52 Q-35 49 -27 54 M-18 56 Q-24 61 -33 58 Q-27 54 -18 56",
      ) +
      path(
        gold,
        "M-39 42 Q-40 37 -37 33 Q-34 39 -39 42 M-35 48 Q-37 42 -34 38 Q-30 43 -35 48 M-29 52 Q-34 47 -30 41 Q-26 45 -29 52 M-21 55 Q-26 52 -25 46 Q-19 49 -21 55",
      ),
  );
  const glint = (x, y) =>
    '<g transform="translate(' +
    x +
    " " +
    y +
    ')">' +
    path(shine, "M-1 -5 H1 V-2 H2 V-1 H5 V1 H2 V2 H1 V5 H-1 V2 H-2 V1 H-5 V-1 H-2 V-2 H-1Z") +
    "</g>";
  return sprite(
    160,
    67,
    7,
    '<g transform="translate(0 3)">' +
      ribbons() +
      pair(handle) +
      body +
      crest +
      laurel +
      glint(-18, 4) +
      glint(34, 25) +
      "</g>",
  );
}

function runner(rank) {
  const [ink, deep, shade, base, mid, light, shine] = metals[rank];
  const silver = rank === 2;
  const handle = silver
    ? pair(
        path(deep, "M-9 5 H-16 V12 L-11 17 H-6 V14 H-10 L-13 11 V8 H-9Z") +
          path(mid, "M-9 4 H-16 V11 L-11 16 H-7 V14 H-10 L-14 10 V6 H-9Z"),
      )
    : pair(
        path(shade, "M-9 7 H-16 V11 L-10 17 H-5 V15 H-9 L-14 10 V9 H-9Z") + path(mid, "M-9 7 H-16 V9 H-9Z"),
      );
  const bowl = silver ? "M-10 4 H10 Q10 20 2 21 H-2 Q-10 20 -10 4" : "M-10 5 H10 L7 15 L2 20 H-2 L-7 15Z";
  const number = silver
    ? "M-3 8 H3 V13 H-1 V15 H3 V17 H-3 V12 H1 V10 H-3Z"
    : "M-3 8 H3 V16 H-3 V14 H1 V13 H-2 V11 H1 V10 H-3Z";
  return sprite(
    34,
    32,
    4,
    handle +
      path(base, bowl) +
      path(mid, silver ? "M-9 4 H4 L2 19 H-4 Q-9 16 -9 4" : "M-10 5 H5 L3 18 H-4 L-7 15Z") +
      path(light, "M-8 5 H-5 L-4 14 H-6Z") +
      path(shade, "M6 6 H10 L7 15 L2 20Z M-3 19 H3 V22 H-3Z M-2 22 H2 V25 L6 28 H-6 L-2 25Z") +
      path(mid, "M-2 22 H0 V26 L-3 28 H-6 L-2 25Z M-4 19 H4 V20 H-4Z M-7 27 H7 V30 H-7Z") +
      path(deep, "M-7 29 H7 V31 H-7Z M-11 3 H11 V6 H-11Z") +
      path(light, "M-11 3 H11 V5 H-11Z M-7 27 H-3 V29 H-7Z") +
      path(shine, "M-9 3 H-5 V5 H-9Z M-8 7 H-6 V10 H-8Z") +
      path(ink, number),
  );
}

export function awards({ base, head, photo, teams }) {
  const [first, ...others] = teams;
  const entry = ({ n, team, proj }) => `<section class="place p${n}">
    ${n === 1 ? champion() : runner(n)}
    <div class="nm">${team}</div><div class="pj">${proj}</div>
  </section>`;
  return `<style>${base(`linear-gradient(to bottom, #d8ebff77, #eaf5ff44 24%, transparent 44%, #08121bc2 66%, #070f17 88%),${photo} 6% 0/auto 1410px`, "#0a1926")}
    .lock,.title{left:0;right:0;display:flex;align-items:center;justify-content:center}
    .lock{top:48px}
    .title{top:133px;gap:20px}
    .title img,.title img+img{height:77px;margin:0}
    .winner{position:absolute;top:222px;width:100%;font-weight:400;font-size:163px;line-height:1;letter-spacing:-.025em;text-align:center}
    .place{text-align:center;color:#fff8e9}
    .place canvas{display:block;margin:auto;image-rendering:pixelated}
    .nm{font-weight:600;white-space:nowrap;font-size:62px;line-height:1.32;letter-spacing:-.01em}
    .pj{font-size:37px;line-height:1.35;font-weight:500}
    .p1{position:absolute;inset:368px 0 auto}
    .p1 canvas{margin:0 -20px}
    .p1 .nm{font-size:139px;color:#ffda72;line-height:1.02;letter-spacing:-.012em}
    .p1 .pj{font-size:49px}
    footer{position:absolute;left:44px;right:44px;top:1050px;display:grid;grid-template-columns:1fr 1fr}

    .p2 .nm{color:#deebfc}.p3 .nm{color:#ffb582;letter-spacing:0}
    .credit{position:absolute;right:12px;bottom:34px;writing-mode:vertical-rl;color:#ced8df;font:13px SpaceMono;letter-spacing:.035em}
  </style><div class="bg"></div>${head}
  <div class="winner">Winner</div>${entry(first)}
  <footer>${others.map(entry).join("")}</footer>
  <div class="credit">Photo © Chmee2 · CC BY 3.0</div>`;
}

// Run inside the rendering page. The native grid keeps the silhouettes sharp
// when the browser enlarges the artwork for the 1080px export.
export async function drawTrophies() {
  const sprites = document.querySelectorAll("canvas[data-sprite]");
  await Promise.all(
    Array.from(sprites, async (canvas) => {
      const img = new Image();
      img.src = "data:image/svg+xml;base64," + canvas.dataset.sprite;
      await img.decode();
      canvas.getContext("2d").drawImage(img, 0, 0);
    }),
  );
}
