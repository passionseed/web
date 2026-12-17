// One character is one whole pixel. The three cups use the same flat palette
// as the first podium draft, with their ranks cut into the bowls.
const cups = {
  1: {
    scale: 22,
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

function trophy(rank) {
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
  return `<svg width="${width * scale}" height="${rows.length * scale}" viewBox="0 0 ${width} ${rows.length}" shape-rendering="crispEdges">${art}</svg>`;
}

function stars() {
  return `<svg class="stars" viewBox="0 0 32 17" shape-rendering="crispEdges">
    <path fill="#fff9df" d="M1 3h1v1h1v1h-1v1h-1v-1h-1v-1h1z M27 9h1v1h1v1h-1v1h-1v-1h-1v-1h1z"/>
    <path fill="#ffcf58" d="M5 10h1v1h1v1h-1v1h-1v-1h-1v-1h1z M30 1h1v1h1v1h-1v1h-1v-1h-1v-1h1z"/>
  </svg>`;
}
export function awards({ base, head, photo, teams }) {
  const [first, ...others] = teams;
  const entry = ({ n, team, proj }) => `<section class="place p${n}">
    <div class="cup">${trophy(n)}</div>
    <div class="nm">${team}</div><div class="pj">${proj}</div>
  </section>`;
  return `<style>${base(`linear-gradient(to bottom, #12160cad 0 18%,#14171066 28%, transparent 40%, #101408c4 64%, #0d110bea 81%, #0c1009fa 100%),${photo} 45% top/cover`, "#0a1926")}
    .lock,.title{left:0;right:0;display:flex;align-items:center;justify-content:center}
    .lock{top:28px}
    .mast{position:absolute;inset:0 0 auto;height:102px;background:#fff8df}
    .title{top:138px;gap:20px;filter:brightness(0) invert(1)}
    .title img,.title img+img{height:77px;margin:0}
    .winner{color:#fffbed;position:absolute;top:231px;width:100%;font-weight:400;font-size:163px;line-height:1;letter-spacing:-.025em;text-align:center}
    .place{text-align:center;color:#fff8e9}
    .cup{display:grid;place-items:center;height:128px}
    .cup svg{position:relative}
    .stars{position:absolute;top:404px;width:704px;left:188px}
    .p1 .cup{height:469px}
    .nm{font-weight:600;white-space:nowrap;font-size:62px;line-height:1.32;letter-spacing:-.01em}
    .pj{font-size:37px;line-height:1.35;font-weight:500}
    .p1{position:absolute;inset:368px 0 auto}
    .p1 .nm{font-size:139px;color:#ffda72;line-height:1.02;letter-spacing:-.012em}
    .p1 .pj{font-size:49px}
    footer{position:absolute;left:44px;right:44px;top:1050px;display:grid;grid-template-columns:1fr 1fr}

    .p2 .nm{color:#deebfc}.p3 .nm{color:#ffb582;letter-spacing:0}
    .credit{position:absolute;right:12px;bottom:34px;writing-mode:vertical-rl;color:#ced8df;font:13px SpaceMono;letter-spacing:.035em}
  </style><div class="bg"></div><div class="mast"></div>${head}${stars()}
  <div class="winner">Winner</div>${entry(first)}
  <footer>${others.map(entry).join("")}</footer>
  <div class="credit">Photo © Vyacheslav Argenberg · CC BY 4.0</div>`;
}
