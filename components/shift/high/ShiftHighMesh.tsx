"use client";

import { useEffect, useRef } from "react";

import { meshPixels } from "@/lib/shift/highMesh";

import local from "./shiftHigh.module.css";

/** One mesh cell is 4 CSS pixels, the size it has on the 1920px slide. */
const CELL = 4;

/**
 * The dithered mesh behind /shift/high, drawn once. Without a canvas (or
 * before it paints) the CSS gradient under it shows the same colours.
 */
export function ShiftHighMesh() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let paintedWidth = 0;

    const paint = () => {
      const box = canvas.getBoundingClientRect();
      // Phones fire resize when the address bar slides away: only a new width repaints.
      if (!box.width || box.width === paintedWidth) return;
      const context = canvas.getContext("2d");
      if (!context) return;
      paintedWidth = box.width;
      const width = Math.ceil(box.width / CELL);
      const height = Math.ceil(box.height / CELL);
      canvas.width = width;
      canvas.height = height;
      const image = context.createImageData(width, height);
      image.data.set(meshPixels(width, height));
      context.putImageData(image, 0, 0);
    };

    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, []);

  return (
    <div className={local.backdrop} aria-hidden="true">
      <canvas ref={ref} className={local.mesh} />
      <div className={local.dim} />
    </div>
  );
}
