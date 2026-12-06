import { Check, ChevronDown, Copy, ExternalLink, X } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";

import type { EvidenceZone } from "@/lib/elemental/board/contract";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import {
  chatgptUrl,
  COLUMN_GUIDES,
  fillPrompt,
  GUIDE_FIELDS,
  type GuideField,
  type GuidePrompt,
  promptFields,
} from "@/lib/elemental/board/guides";

const PANEL_WIDTH = 380;
const EDGE = 12;
const PANEL_MIN_HEIGHT = 320;

type Values = Partial<Record<GuideField, string>>;

/** The short blanks (who, what problem, which prototype) are kept per board, so a team types them once. */
const fieldsKey = (boardId: string) => `wb-guide-fields:${boardId}`;

function readValues(boardId: string): Values {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(fieldsKey(boardId)) ?? "{}");
    if (!raw || typeof raw !== "object") return {};
    const out: Values = {};
    for (const key of ["target", "problem", "prototype"] as const) {
      const value = (raw as Record<string, unknown>)[key];
      if (typeof value === "string") out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

function saveValues(boardId: string, values: Values) {
  const { paste: _paste, ...kept } = values;
  try {
    localStorage.setItem(fieldsKey(boardId), JSON.stringify(kept));
  } catch {
    // Storage blocked: the blanks are just empty next time.
  }
}

type Props = {
  at: { x: number; y: number };
  zone: EvidenceZone;
  boardId: string;
  onClose: () => void;
};

/** One column's guide: why, how, and prompts that open ChatGPT with the team's blanks filled in. */
export function ColumnGuidePanel({ at, zone, boardId, onClose }: Props) {
  const guide = COLUMN_GUIDES[zone];
  const title = BOARD_COPY.columns[zone].title;
  const [values, setValues] = useState<Values>(() => readValues(boardId));
  const [openPrompt, setOpenPrompt] = useState(0);
  const panel = useRef<HTMLDivElement>(null);

  // Focus moves into the panel on the next frame (see CardVersionsLayer: Excalidraw's blur handler).
  useEffect(() => {
    const frame = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("button")?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  // Excalidraw catches Escape in text fields first, so listen in the capture phase.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [onClose]);

  const setValue = (field: GuideField, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    saveValues(boardId, next);
  };

  // Opens below the chip, right-aligned with it, and never runs off the screen.
  const viewW = typeof window !== "undefined" ? window.innerWidth : 1200;
  const viewH = typeof window !== "undefined" ? window.innerHeight : 800;
  const width = Math.min(PANEL_WIDTH, viewW - 2 * EDGE);
  const left = Math.min(Math.max(at.x - width, EDGE), viewW - width - EDGE);
  const top = Math.min(Math.max(at.y + 6, EDGE), viewH - PANEL_MIN_HEIGHT - EDGE);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={`อ่านก่อนทำ: ${title}`}
      className="wb-window wb-version-panel wb-guide-panel pointer-events-auto absolute flex flex-col"
      style={{ left, top, width, maxHeight: viewH - top - EDGE }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="wb-rule flex items-center justify-between border-b px-4 py-2.5">
        <p className="text-sm font-semibold">อ่านก่อนทำ · {title}</p>
        <button type="button" onClick={onClose} aria-label="ปิด · Close" className="wb-window__btn -mr-2">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto">
        <div className="wb-rule space-y-3 border-b px-4 py-3">
          <p className="text-sm font-semibold leading-relaxed">{guide.why}</p>
          <ol className="space-y-1.5 text-sm leading-relaxed">
            {guide.steps.map((step, i) => (
              <li key={step} className="flex gap-2.5">
                <span className="wb-num wb-guide-step">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-2 px-4 py-3">
          <p className="text-xs font-semibold">ให้ ChatGPT ช่วย</p>
          {guide.prompts.map((prompt, i) => (
            <PromptCard
              key={prompt.label}
              prompt={prompt}
              open={openPrompt === i}
              onToggle={() => setOpenPrompt(openPrompt === i ? -1 : i)}
              values={values}
              onChange={setValue}
            />
          ))}
          <p className="wb-soft pt-1 text-xs leading-relaxed">ChatGPT ช่วยคิดได้ แต่คำตอบจริงมาจากคนที่ทีมไปคุย</p>
        </div>
      </div>
    </div>
  );
}

function PromptCard(props: {
  prompt: GuidePrompt;
  open: boolean;
  onToggle: () => void;
  values: Values;
  onChange: (field: GuideField, value: string) => void;
}) {
  const { prompt, open, onToggle, values, onChange } = props;
  const [copied, setCopied] = useState(false);
  const fields = promptFields(prompt.text);
  const filled = fillPrompt(prompt.text, values);
  const missing = fields.filter((f) => !values[f]?.trim());

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(filled);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the prompt is still on screen to select by hand.
    }
  };

  // Copied too, so the prompt is ready to paste if ChatGPT opens without it.
  const openChatgpt = () => {
    void copy();
    window.open(chatgptUrl(filled), "_blank", "noopener,noreferrer");
  };

  return (
    <div className="wb-guide-prompt rounded-lg">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold"
      >
        {prompt.label}
        <ChevronDown className={`h-4 w-4 flex-none transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-2.5 px-3 pb-3">
          {fields.map((field) => {
            const spec = GUIDE_FIELDS[field];
            const common = {
              value: values[field] ?? "",
              placeholder: spec.placeholder,
              onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(field, e.target.value),
              className: "w-full rounded-md px-2.5 py-1.5 text-sm",
            };
            return (
              <label key={field} className="block space-y-1">
                <span className="text-xs font-medium">{spec.label}</span>
                {spec.multiline ? <textarea rows={4} {...common} /> : <input type="text" {...common} />}
              </label>
            );
          })}
          <p className="wb-guide-preview wb-soft max-h-28 overflow-y-auto whitespace-pre-wrap rounded-md px-2.5 py-2 text-xs leading-relaxed">
            {filled}
          </p>
          {missing.length > 0 && (
            <p className="wb-soft text-xs">ยังไม่ได้เติม: {missing.map((f) => GUIDE_FIELDS[f].label).join(", ")}</p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={openChatgpt} className="wb-save flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium">
              เปิดใน ChatGPT
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void copy()}
              aria-label="คัดลอกพรอมต์"
              className="wb-btn wb-btn--quiet flex items-center gap-1.5 px-3 py-2 text-sm"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "คัดลอกแล้ว" : "คัดลอก"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
