import QRCode from "qrcode";

// One character is one whole pixel. The three cups use the same flat palette
// as the first podium draft, with their ranks cut into the bowls.
const cups = {
  1: {
    scale: 14,
    colors: ["#ffcf58", "#fff6ce", "#cd8d22"],
    rows: [
      "....YYYYYYYYYYYYY....",
      "YYYYYWWYYYYYYYYYYYYYY",
      "Y...YWYYYYNYYYYYY...Y",
      "Y...YWYYYNNYYYYYY...Y",
      "Y...YWYYYYNYYYYYY...Y",
      "YY..YWYYYYNYYYYYY..YY",
      ".YYYYYYYYNNNYYYYYYYY.",
      ".....YYYYYYYYYYY.....",
      "......YYYYYYYYY......",
      ".......YYYYYYY.......",
      ".........YYY.........",
      "..........Y..........",
      "..........Y..........",
      ".........YYY.........",
      ".......DDDDDDD.......",
      "......YWYYYYYYY......",
      ".....YYYYYYYYYYY.....",
      ".....DDDDDDDDDDD.....",
    ],
  },
  2: {
    scale: 9,
    colors: ["#dfe2e5", "#ffffff", "#9aa0a6"],
    rows: [
      "...YYYYYYYYY...",
      "YYYYWYYYYYYYYYY",
      "Y..YWYNNNYYY..Y",
      "Y..YWYYYNYYY..Y",
      "Y..YYYNNNYYY..Y",
      "YYYYYYNYYYYYYYY",
      "....YYNNNYY....",
      "....YYYYYYY....",
      "......YYY......",
      ".......Y.......",
      ".......Y.......",
      ".....YYYYY.....",
      "....DDDDDDD....",
    ],
  },
  3: {
    scale: 10,
    colors: ["#e8a16d", "#ffce9f", "#ab5d34"],
    rows: [
      "YYYYYYYYYYY",
      "YWYYYYYYYYY",
      ".WYYNNNYYY.",
      ".WYYYYNYYY.",
      ".YYYNNNYYY.",
      "..YYYYNYY..",
      "..YYNNNYY..",
      "...YYYYY...",
      ".....Y.....",
      ".....Y.....",
      "...YYYYY...",
      "..DDDDDDD..",
    ],
  },
};

function trophy(rank, pixelSize) {
  const {
    rows,
    scale,
    colors: [Y, W, D],
  } = cups[rank];
  const palette = { Y, W, D, N: rank === 1 ? "#392c18" : "#212119" };
  const width = rows[0].length;
  const art = rows
    .map((row, y) => {
      if (row.length !== width) throw new Error(`Bad pixel row ${y} on cup ${rank}`);
      return [...row]
        .map((key, x) =>
          key === "." ? "" : `<rect x="${x}" y="${y}" width="1" height="1" fill="${palette[key]}"/>`,
        )
        .join("");
    })
    .join("");
  return `<svg width="${width * (pixelSize ?? scale)}" height="${rows.length * (pixelSize ?? scale)}" viewBox="0 0 ${width} ${rows.length}" shape-rendering="crispEdges">${art}</svg>`;
}

function stars() {
  return `<svg class="stars" viewBox="0 0 32 17" shape-rendering="crispEdges">
    <path fill="#fff9df" d="M1 3h1v1h1v1h-1v1h-1v-1h-1v-1h1z M27 9h1v1h1v1h-1v1h-1v-1h-1v-1h1z"/>
    <path fill="#ffcf58" d="M5 10h1v1h1v1h-1v1h-1v-1h-1v-1h1z M30 1h1v1h1v1h-1v1h-1v-1h-1v-1h1z"/>
  </svg>`;
}

// Match SponsorBand in components/hackathon/poster/elemental/qa/ElementalQaPoster.tsx.
// Use the same rounded widths and tier heights as the feed export.
const sponsors = [
  ["yintian-trim.png", 139, 80],
  ["airgradient-blue.svg", 158, 80],
  ["gepp-trim.png", 100, 54],
  ["dhas-trim.png", 45, 54],
  ["delalita-trim.png", 96, 54],
  ["cocori-trim.png", 59, 54],
  ["ai-kid-school-trim.png", 126, 36],
  ["rdcw-slip-verify-trim.png", 46, 46],
];

function sponsorBand() {
  const folder = new URL("../../../../public/hackathon/elemental/sponsor/", import.meta.url);
  const logos = sponsors.map(
    ([file, width, height]) => `<img src="${new URL(file, folder)}" width="${width}" height="${height}">`,
  );
  return `<footer>${logos.join("")}</footer>`;
}

function frameFooter() {
  return `${sponsorBand()}<div class="credit">Photo © Vyacheslav Argenberg · CC BY 4.0</div>`;
}

const frameCss = `
    .lock,.title{left:0;right:0;display:flex;align-items:center;justify-content:center}
    .lock{top:24px}
    .mast{position:absolute;inset:0 0 auto;height:186px;background:#f3efe6}
    .title{top:90px;gap:18px}
    .title img,.title img+img{height:70px;margin:0}
    footer{position:absolute;inset:auto 0 0;height:136px;padding:28px 64px;display:flex;align-items:center;justify-content:space-between;gap:20px;background:#f3efe6}
    footer img{display:block;height:auto;mix-blend-mode:multiply}
    footer img:last-child{mix-blend-mode:normal}
    .credit{position:absolute;right:12px;bottom:158px;writing-mode:vertical-rl;color:#ced8df;font:13px SpaceMono;letter-spacing:.035em}
`;

export function awards({ base, head, photo, teams }) {
  const [first, ...others] = teams;
  const entry = ({ n, team, proj }) => `<section class="place p${n}">
    <div class="cup">${trophy(n)}</div>
    <div class="nm">${team}</div><div class="pj">${proj}</div>
  </section>`;
  return `<style>${base(`linear-gradient(to bottom, #12160cad 0 18%,#14171066 25%, transparent 35%, #101408c4 54%, #0d110bd9 68%, #0c1009fa 91%),${photo} 45% top/cover`, "#0a1926")}
    ${frameCss}
    .winner{color:#fffbed;position:absolute;top:199px;width:100%;font-weight:400;font-size:129px;line-height:1;letter-spacing:-.025em;text-align:center}
    .place{text-align:center;color:#fff8e9}
    .cup{display:grid;place-items:center;height:128px}
    .cup svg{position:relative}
    .stars{position:absolute;top:362px;width:480px;left:300px}
    .p1 .cup{height:334px}
    .nm{font-weight:600;white-space:nowrap;font-size:62px;line-height:1.32;letter-spacing:-.01em}
    .pj{font-size:37px;line-height:1.35;font-weight:500}
    .p1{position:absolute;inset:306px 0 auto}
    .p1 .nm{font-size:102px;color:#ffda72;line-height:1.02;letter-spacing:-.012em}
    .p1 .pj{font-size:41px}
    .runners{position:absolute;left:44px;right:44px;top:828px;display:grid;grid-template-columns:1fr 1fr}

    .swipe{position:absolute;bottom:160px;width:100%;display:flex;justify-content:center;align-items:center;gap:19px;color:#ffdf84;font-size:38px;font-weight:500}
    .p2 .nm{color:#deebfc}.p3 .nm{color:#ffb582;letter-spacing:0}
  </style><div class="bg"></div><div class="mast"></div>${head}${stars()}
  <div class="winner">Winner</div>${entry(first)}
  <div class="runners">${others.map(entry).join("")}</div>
  <div class="swipe">เลื่อนเพื่อดูว่าทำไมชนะ
    <svg width="48" height="32" viewBox="0 0 12 8" fill="currentColor">
      <path d="M0 3h8V2H7V1H6V0H8V1H9V2h1v1h2v2h-2v1H9v1H8v1H6V7H7V6H8V5H0z"/>
    </svg>
  </div>${frameFooter()}`;
}

export function elementWinners({ base, head }, winners, iconFor, cup) {
  // Place each illustration's focal point in the narrow strip beside its winner.
  const plates = {
    fire: ["#23120d", "60%", 590],
    water: ["#0b211f", "74%", 545],
    air: ["#1f2016", "61%", 600],
    earth: ["#211a11", "66%", 525],
    aether: ["#19132a", "41%", 530],
  };
  const bands = Object.entries(plates).map(([key, [ink, focus, width]]) => {
    const { award, color, team, project } = winners.find((winner) => winner.key === key);
    const src = new URL(`./sources/plate-${key}.jpg`, import.meta.url);
    return `<section class="band ${key}" style="--ink:${ink};--accent:${color}">
      <div class="plate" style="background:url(${src}) center ${focus}/cover;width:${width}px"></div>
      <div class="symbol">${iconFor(key, 90)}</div>
      <div class="copy">
        <div class="prize">${award} · ${project}</div>
        <div class="nm">${team}</div>
      </div>
    </section>`;
  });
  return `<style>${base("#0e100b", "#fff9eb")}
    ${frameCss}
    .banner{position:absolute;inset:186px 0 auto;height:168px;display:flex;align-items:center;justify-content:center;gap:96px;padding-left:42px}
    .mast,.banner{background:#fff}
    .cup{position:relative}
    .stars{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:212px}
    .stars path:first-child{fill:#243829}
    .stars path:last-child{fill:#db9217}
    .winner{color:#1d211f;font-size:126px;line-height:1;letter-spacing:-.025em;margin-bottom:0}
    .lock span{color:#171911}
    .bands{position:absolute;inset:354px 0 136px;display:grid;grid-template-rows:repeat(5,1fr)}
    .band{position:relative;display:flex;align-items:center;gap:36px;padding-left:58px;background:var(--ink);overflow:hidden}
    .plate{position:absolute;inset:0 0 0 auto;mask-image:linear-gradient(90deg,transparent,#0002 16%,black 58%)}
    .water .plate{transform:scaleX(-1);mask-image:linear-gradient(270deg,transparent,#0002 16%,black 58%)}
    .earth .symbol{transform:translateY(-10px)}
    .water .symbol{transform:translateX(10px)}
    .symbol{width:108px;display:grid;place-items:center}
    .copy{position:relative;white-space:nowrap}
    .prize{font-size:33px;font-weight:500;line-height:1.4;color:var(--accent)}
    .nm{font-size:63px;line-height:1.26;font-weight:600}
  </style><div class="mast"></div>${head}
    <div class="banner"><div class="cup">${cup}${stars()}</div><div class="winner">Winner</div></div>
    <main class="bands">${bands.join("")}</main>${sponsorBand()}`;
}

export async function prizeSlide({ base, head, photo }, item, index, total, icon) {
  const gallery = await QRCode.toString(`https://www.passionseed.org/hackathon/elemental/gallery/${item.gallery}`, {
    type: "svg",
    margin: 4,
    width: 196,
    color: { dark: "#0c1009", light: "#fff9eb" },
  });
  const art = item.images
    .map(
      (file) =>
        `<img src="https://pseed-dev.s3.us-east-005.backblazeb2.com/hackathon/elemental/handins/elemental-2026/${file}" alt="${item.project}">`,
    )
    .join("");
  const mark = icon ?? trophy(index + 1, [6, 8, 9][index]);
  return `<style>${base(`linear-gradient(#101409c4 0 25%,#0e110aaa 44%,#0c1009f2 68%,#0c1009 90%),${photo} 45% top/cover`, "#fff9eb")}
    ${frameCss}
    .identity{position:absolute;inset:186px 64px auto;display:flex;align-items:center;gap:28px;height:189px}
    .mark{display:grid;place-items:center;width:126px;flex:none}
    .prize{color:${item.color};font-size:36px;font-weight:500;line-height:1.3}
    .nm{font-size:72px;font-weight:600;line-height:1.28;white-space:nowrap}
    .counter{margin-left:auto;font:26px SpaceMono;letter-spacing:.04em;align-self:flex-start;margin-top:41px}
    .art{position:absolute;top:375px;left:64px;right:64px;height:510px;display:flex;justify-content:center;gap:16px}
    .art img{max-width:100%;max-height:100%;object-fit:contain}
    .story{position:absolute;top:922px;left:64px;right:284px}
    .statement{color:${item.color};font-size:46px;font-weight:600;line-height:1.44;white-space:nowrap}
    .lines{margin-top:14px;font-size:33px;font-weight:400;line-height:1.62;white-space:nowrap}
    .gallery{position:absolute;right:64px;top:925px;color:${item.color};text-align:center;font-size:28px;font-weight:600;line-height:1.4}
    .gallery svg{display:block;margin-bottom:9px}
  </style><div class="bg"></div><div class="mast"></div>${head}
    <div class="identity"><div class="mark">${mark}</div>
      <div><div class="prize">${item.award} · ${item.project}</div><div class="nm">${item.team}</div></div>
      <div class="counter">0${index + 2} / 0${total + 1}</div>
    </div>
    <div class="art">${art}</div>
    <div class="story"><div class="statement">${item.headline}</div><div class="lines">${item.lines.join("<br>")}</div></div>
    <div class="gallery">${gallery}สแกนดูผลงาน</div>
    ${frameFooter()}`;
}
