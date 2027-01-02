import type { ComponentProps } from "react";

import { LINE_MAX } from "@/lib/shift-high/loop";

import s from "./loop.module.css";

/** Say how much room is left once this share of it is. */
const NEARLY = 0.15;

type Props = Omit<ComponentProps<"textarea">, "value" | "maxLength"> & { value: string; /** The most letters it takes, LINE_MAX when left out. */ max?: number };

/** A text box that says when it is nearly full, so nothing is ever cut off without a word. DRAFT */
export function LineBox({ value, max = LINE_MAX, ...rest }: Props) {
  const left = max - value.length;
  return (
    <>
      <textarea {...rest} value={value} maxLength={max} />
      <span className={s.left} aria-live="polite">
        {left <= max * NEARLY && (left > 0 ? `เหลืออีก ${left} ตัวอักษร` : `เต็ม ${max} ตัวอักษรแล้ว ที่เกินมาไม่ได้เก็บไว้`)}
      </span>
    </>
  );
}
