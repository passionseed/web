import type { ComponentProps } from "react";

import { LINE_MAX } from "@/lib/shift-high/loop";

import s from "./loop.module.css";

/** Say how much room is left once this little of it is. */
const NEARLY = 40;

type Props = Omit<ComponentProps<"textarea">, "value" | "maxLength"> & { value: string };

/** A text box that says when it is nearly full, so nothing is ever cut off without a word. DRAFT */
export function LineBox({ value, ...rest }: Props) {
  const left = LINE_MAX - value.length;
  return (
    <>
      <textarea {...rest} value={value} maxLength={LINE_MAX} />
      <span className={s.left} aria-live="polite">
        {left <= NEARLY && (left > 0 ? `เหลืออีก ${left} ตัวอักษร` : `เต็ม ${LINE_MAX} ตัวอักษรแล้ว ที่เกินมาไม่ได้เก็บไว้`)}
      </span>
    </>
  );
}
