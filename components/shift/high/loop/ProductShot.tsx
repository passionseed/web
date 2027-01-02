import type { Product } from "@/lib/shift-high/loop";

import s from "./product.module.css";

/** The product's first screen. Drawn for the made-up teams; a real team's would be a screenshot. */
export function ProductShot({ product, large = false }: { product: Product; large?: boolean }) {
  const { title, rows, button } = product.screen;
  return (
    <div className={s.phone} data-large={large ? "true" : undefined} role="img" aria-label={`หน้าแรกของ ${product.name}: ${title} ${rows.join(" ")} ปุ่ม ${button}`}>
      <p className={s.app}>{product.name}</p>
      <p className={s.title}>{title}</p>
      {rows.map((row) => (
        <p key={row} className={s.row}>
          {row}
        </p>
      ))}
      <p className={s.button}>{button}</p>
    </div>
  );
}
