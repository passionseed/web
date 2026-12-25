import type { ReactNode } from "react";

import s from "./board.module.css";

/** The canvas's own size, in the area's units. */
export const CANVAS = { width: 338, height: 176 };

type Tone = "yellow" | "pink" | "blue" | "green" | "paper";

function Head({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <text className={s.canvasHead} x={x} y={y}>
      {children}
    </text>
  );
}

function Cell({ x, y, width, height, tone }: { x: number; y: number; width: number; height: number; tone: Tone }) {
  return <rect className={s.cell} data-tone={tone} x={x} y={y} width={width} height={height} rx={5} />;
}

/** A few cases down, three things to write about each. People and samples are numbers, never names. */
function Rows({ name, count, heads, tones }: { name: string; count: number; heads: [string, string, string]; tones: [Tone, Tone, Tone] }) {
  const step = 140 / count;
  return (
    <>
      {heads.map((head, i) => (
        <Head key={head} x={50 + i * 96} y={20}>
          {head}
        </Head>
      ))}
      {Array.from({ length: count }, (_, row) => (
        <g key={row}>
          <text className={s.canvasText} x={8} y={28 + step * row + step / 2 + 3}>{`${name} ${row + 1}`}</text>
          {tones.map((tone, i) => (
            <Cell key={heads[i]} x={50 + i * 96} y={28 + row * step} width={91} height={step - 5} tone={tone} />
          ))}
        </g>
      ))}
    </>
  );
}

/** Three things side by side, in the order they are filled in. */
function Columns({ heads, tones }: { heads: [string, string, string]; tones: [Tone, Tone, Tone] }) {
  return (
    <>
      {heads.map((head, i) => (
        <g key={head}>
          <Head x={8 + i * 110} y={20}>
            {head}
          </Head>
          <Cell x={8 + i * 110} y={28} width={102} height={136} tone={tones[i]} />
        </g>
      ))}
    </>
  );
}

/** Two sketches side by side, what the outside person changed, and the date they agreed to. */
function TwoSketches() {
  return (
    <>
      <Head x={8} y={20}>แบบที่ 1</Head>
      <Cell x={8} y={28} width={76} height={136} tone="paper" />
      <Head x={94} y={20}>แบบที่ 2</Head>
      <Cell x={94} y={28} width={76} height={136} tone="paper" />
      <Head x={182} y={20}>เขาแก้ตรงไหน</Head>
      <Cell x={182} y={28} width={148} height={50} tone="pink" />
      <Head x={182} y={98}>ใคร งานไหน วันไหน</Head>
      <Cell x={182} y={106} width={148} height={58} tone="green" />
    </>
  );
}

function FourParts() {
  const parts: [string, Tone][] = [["1. ใครเจอเรื่องนี้", "pink"], ["2. เปิดของจริง", "blue"], ["3. เคยเดาผิดเรื่อง", "yellow"], ["4. ขอ 1 อย่าง", "green"]];
  return (
    <>
      {parts.map(([part, tone], i) => {
        const x = 8 + (i % 2) * 165;
        const y = 8 + Math.floor(i / 2) * 83;
        return (
          <g key={part}>
            <Cell x={x} y={y} width={157} height={76} tone={tone} />
            <Head x={x + 10} y={y + 22}>
              {part}
            </Head>
          </g>
        );
      })}
    </>
  );
}

const CANVASES: Record<number, ReactNode> = {
  1: <Rows name="คน" count={3} heads={["เจอที่ไหน", "ครั้งล่าสุด", "ไปดูได้ไหม"]} tones={["yellow", "yellow", "green"]} />,
  2: <Columns heads={["เราเดาว่า", "เห็นจริง", "นับได้"]} tones={["yellow", "blue", "pink"]} />,
  3: <TwoSketches />,
  4: <Rows name="ชิ้น" count={3} heads={["ตัวอย่าง", "ผลที่ได้", "เหมือนไหม"]} tones={["yellow", "blue", "green"]} />,
  5: <Columns heads={["ไปต่อ ถ้า", "แก้ก่อน ถ้า", "หยุด ถ้า"]} tones={["green", "yellow", "pink"]} />,
  6: <Columns heads={["ก่อนใช้", "หลังใช้", "เขาบอกว่า"]} tones={["yellow", "blue", "green"]} />,
  7: <FourParts />,
};

/** One stop's optional canvas, blank, inside an SVG whose units are the area's. Words are a DRAFT for Big. */
export function StopCanvas({ stop }: { stop: number }) {
  return (
    <>
      <rect className={s.canvas} width={CANVAS.width} height={CANVAS.height} rx={8} />
      {CANVASES[stop]}
    </>
  );
}
