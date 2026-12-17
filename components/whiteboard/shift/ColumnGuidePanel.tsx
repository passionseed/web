import { Check, Copy, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { EvidenceZone } from "@/lib/elemental/board/contract";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import { chatgptUrl, COLUMN_GUIDES } from "@/lib/elemental/board/guides";

const PANEL_WIDTH = 360;
const EDGE = 12;
const PANEL_MIN_HEIGHT = 280;

type Props = {
  at: { x: number; y: number };
  zone: EvidenceZone;
  onClose: () => void;
};

/**
 * One column's guide on a single flat surface: why, how, and one button that
 * opens ChatGPT as a coach for this step. No cards or boxes inside it.
 */
export function ColumnGuidePanel({ at, zone, onClose }: Props) {
  const { why, steps, prompt } = COLUMN_GUIDES[zone];
  const title = BOARD_COPY.columns[zone].title;
  const [copied, setCopied] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  // Focus moves into the panel on the next frame (see CardVersionsLayer: Excalidraw's blur handler).
  useEffect(() => {
    const frame = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("[data-primary]")?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  // Excalidraw catches Escape first when the canvas has focus, so listen in the capture phase.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the ChatGPT link still carries the prompt.
    }
  };

  // Copied too, so the prompt is ready to paste if ChatGPT opens without it.
  const openChatgpt = () => {
    void copy();
    window.open(chatgptUrl(prompt.text), "_blank", "noopener,noreferrer");
  };

  // Opens below the chip, right-aligned with it, and never runs off the screen.
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;
  const width = Math.min(PANEL_WIDTH, viewW - 2 * EDGE);
  const left = Math.min(Math.max(at.x - width, EDGE), viewW - width - EDGE);
  const top = Math.min(Math.max(at.y + 6, EDGE), viewH - PANEL_MIN_HEIGHT - EDGE);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={`อ่านก่อนทำ: ${title}`}
      className="wb-window wb-guide-panel pointer-events-auto absolute overflow-y-auto px-4 pb-4 pt-3"
      style={{ left, top, width, maxHeight: viewH - top - EDGE }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-semibold">{title}</p>
        <button type="button" onClick={onClose} aria-label="ปิด · Close" className="wb-window__btn -mr-2">
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="text-sm leading-relaxed">{why}</p>
      <ol className="mt-3 space-y-2 text-sm leading-relaxed">
        {steps.map((step, i) => (
          <li key={step} className="flex gap-2.5">
            <span className="wb-num wb-soft w-3 flex-none pt-px text-xs">{i + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <hr className="wb-guide-rule my-4" />

      <p className="text-sm font-semibold leading-snug">{prompt.label}</p>
      <p className="wb-soft mt-1 text-xs leading-relaxed">ChatGPT จะสอนสั้น ๆ แล้วให้ทีมลองทำเอง ไม่ทำแทน</p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          data-primary
          onClick={openChatgpt}
          className="wb-guide-go flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium"
        >
          เปิดใน ChatGPT
          <ExternalLink className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => void copy()} className="wb-guide-link flex items-center gap-1 text-sm">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "คัดลอกแล้ว" : "คัดลอกพรอมต์"}
        </button>
      </div>
    </div>
  );
}
