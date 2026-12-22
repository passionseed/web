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

/** Five people down, three things to write about each. People are numbers, never names. */
function FivePeople({ heads, tones }: { heads: [string, string, string]; tones: [Tone, Tone, Tone] }) {
  return (
    <>
      {heads.map((head, i) => (
        <Head key={head} x={46 + i * 97} y={20}>
          {head}
        </Head>
      ))}
      {[1, 2, 3, 4, 5].map((person, row) => (
        <g key={person}>
          <text className={s.canvasText} x={8} y={45 + row * 28}>{`คน ${person}`}</text>
          {tones.map((tone, i) => (
            <Cell key={heads[i]} x={46 + i * 97} y={28 + row * 28} width={92} height={24} tone={tone} />
          ))}
        </g>
      ))}
    </>
  );
}

function TodayAndChoice() {
  return (
    <>
      <Head x={8} y={20}>ตอนนี้แก้ยังไง</Head>
      <Cell x={8} y={28} width={102} height={136} tone="yellow" />
      <Head x={118} y={20}>เสียอะไรไป</Head>
      <Cell x={118} y={28} width={102} height={136} tone="pink" />
      <Head x={228} y={20}>ทีมเลือก</Head>
      <Cell x={228} y={28} width={102} height={136} tone="green" />
      {["ไปต่อ", "ทำให้เล็กลง", "เลิกทำ"].map((choice, i) => (
        <g key={choice}>
          <circle className={s.canvasLine} cx={242} cy={52 + i * 30} r={5} />
          <text className={s.canvasText} x={253} y={57 + i * 30}>
            {choice}
          </text>
        </g>
      ))}
    </>
  );
}

function FirstScreen() {
  return (
    <>
      <Head x={8} y={20}>หน้าจอแรก</Head>
      <Cell x={8} y={28} width={86} height={140} tone="paper" />
      {["ช่วยใคร", "ทำอะไร", "เขาได้อะไร"].map((head, i) => (
        <g key={head}>
          <Head x={108} y={46 + i * 33}>
            {head}
          </Head>
          <Cell x={180} y={28 + i * 33} width={150} height={27} tone="yellow" />
        </g>
      ))}
      <Head x={108} y={152}>เขาว่ายังไง</Head>
      <Cell x={180} y={128} width={150} height={40} tone="blue" />
    </>
  );
}

function ThreeSteps() {
  return (
    <>
      <Head x={8} y={20}>คนใช้ทำอะไรบ้าง</Head>
      <Head x={8} y={106}>ติดตรงไหน</Head>
      <path className={s.canvasLine} d="M100 57h20M212 57h20" />
      {["เปิดลิงก์", "ทำงานหลัก", "ได้ผลลัพธ์"].map((step, i) => (
        <g key={step}>
          <Cell x={8 + i * 112} y={28} width={98} height={56} tone="blue" />
          <text className={s.canvasText} x={57 + i * 112} y={61} textAnchor="middle">
            {step}
          </text>
          <Cell x={8 + i * 112} y={114} width={98} height={52} tone="pink" />
        </g>
      ))}
    </>
  );
}

function FourParts() {
  const parts: [string, Tone][] = [["1. ใครเจอปัญหา", "pink"], ["2. เปิดของจริง", "blue"], ["3. เคยคิดผิดเรื่องนี้", "yellow"], ["4. ขอ 1 อย่าง", "green"]];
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
  1: <FivePeople heads={["เขาพูดว่าอะไร", "เจอบ่อยไหม", "หนักแค่ไหน"]} tones={["yellow", "pink", "pink"]} />,
  2: <TodayAndChoice />,
  3: <FirstScreen />,
  4: <ThreeSteps />,
  5: <FivePeople heads={["เขาทำอะไร", "หยุดตรงไหน", "เราแก้อะไร"]} tones={["yellow", "pink", "green"]} />,
  6: <FivePeople heads={["กลับมาเองไหม", "กี่ครั้ง", "เพราะอะไร"]} tones={["green", "green", "yellow"]} />,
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
