"use client";

import { useEffect, useRef, useState } from "react";
import type { Annoyance, Tone } from "@/lib/next/problems/content";
import { drawPaper } from "@/lib/next/problems/drawPaper";
import { BLANK, fillTool, type Ending } from "@/lib/next/problems/fill";
import { Sheet } from "../ui/Sheet";
import { Choices, Quiet, WordsField } from "./parts";
import parts from "./parts.module.css";
import styles from "./useToday.module.css";

const TONES = [
  { id: "soft", text: "พูดนุ่มๆ" },
  { id: "firm", text: "พูดชัดๆ" },
];
const ENDINGS = [
  { id: "ค่ะ", text: "ค่ะ" },
  { id: "ครับ", text: "ครับ" },
];

/** next/font hides the real family name behind a CSS variable. */
function fontOf(name: string): string {
  return getComputedStyle(document.body).getPropertyValue(name).trim() || "sans-serif";
}

function canShareImage(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  return navigator.canShare({ files: [new File([""], "sign.png", { type: "image/png" })] });
}

/** The sign or list, drawn as it will print. Hands back a ready picture, so a tap can share it at once. */
function Paper({ kind, title, lines, onPicture }: { kind: "sign" | "list"; title: string; lines: string[]; onPicture: (blob: Blob | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = lines.join("\n");
  useEffect(() => {
    let stale = false;
    const fonts = { display: fontOf("--font-kodchasan"), text: fontOf("--font-bai-jamjuree") };
    const draw = () => {
      if (stale || !canvas.current) return;
      drawPaper(canvas.current, { kind, title, lines: text.split("\n") }, fonts);
      canvas.current.toBlob((blob) => !stale && onPicture(blob), "image/png");
    };
    // Draw straight away, then again once the Thai letters have arrived.
    draw();
    Promise.all([document.fonts.load(`700 80px ${fonts.display}`, text), document.fonts.load(`600 80px ${fonts.text}`, text)])
      .then(draw)
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [kind, title, text, onPicture]);
  return <canvas ref={canvas} className={styles.paper} role="img" aria-label={`${title}: ${lines.join(" ")}`} />;
}

interface UseTodayProps {
  annoyance: Annoyance;
  tone?: Tone;
}

/**
 * What an owner gets the moment they say what annoys them: the sign, message or
 * list for it, ready to use today, whether or not a team ever comes.
 */
export function UseToday({ annoyance, tone: startTone = "soft" }: UseTodayProps) {
  const { tool } = annoyance;
  const [tone, setTone] = useState<Tone>(startTone);
  const [ending, setEnding] = useState<Ending>("ค่ะ");
  const [slots, setSlots] = useState<Record<string, string>>({});
  const [own, setOwn] = useState<string | null>(null);
  const [picture, setPicture] = useState<Blob | null>(null);
  const [showPicture, setShowPicture] = useState<string | null>(null);
  const [said, setSaid] = useState("");

  const ready = fillTool(tool, tone, ending, slots);
  const lines = own === null ? ready : own.split("\n").map((line) => line.trim()).filter(Boolean);
  const hasEnding = /\{ค่ะ\}|\{คะ\}/.test([...tool.soft, ...tool.firm].join(""));


  async function copy() {
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setSaid(lines.some((line) => line.includes(BLANK)) ? "ก๊อปแล้ว อย่าลืมเติมช่องว่างก่อนส่ง" : "ก๊อปแล้ว เอาไปวางในไลน์ได้เลย");
    } catch {
      setOwn(lines.join("\n"));
      setSaid("ก๊อปให้ไม่ได้ กดค้างที่ข้อความแล้วเลือกคัดลอกได้เลย");
    }
  }

  async function save() {
    if (!picture) return;
    if (canShareImage()) {
      try {
        await navigator.share({ files: [new File([picture], "sign.png", { type: "image/png" })] });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const reader = new FileReader();
    reader.onload = () => setShowPicture(String(reader.result));
    reader.readAsDataURL(picture);
  }

  return (
    <div className={styles.tool}>
      {tool.kind === "chat" ? (
        <p className={styles.message}>{lines.map((line, index) => <span key={index}>{line}</span>)}</p>
      ) : (
        <Paper kind={tool.kind} title={tool.name} lines={lines} onPicture={setPicture} />
      )}

      <div className={styles.act}>
        {tool.kind === "chat" ? (
          <Quiet onClick={copy}>ก๊อปข้อความ</Quiet>
        ) : (
          <Quiet onClick={save} disabled={!picture}>เก็บเป็นรูป</Quiet>
        )}
        <Quiet onClick={() => setOwn(own === null ? lines.join("\n") : null)} aria-expanded={own !== null}>
          {own === null ? "แก้คำเอง" : "ใช้คำเดิม"}
        </Quiet>
      </div>
      <p role="status" className={styles.said}>{said}</p>

      {own !== null && <WordsField label="แก้ได้เลย" value={own} onChange={setOwn} max={220} rows={4} />}

      {own === null && (
        <div className={styles.options}>
          {(tool.slots ?? []).map((slot) => (
            <label key={slot.id} className={parts.field}>
              <span className={parts.legend}>{slot.label}</span>
              <input
                className="nx-input"
                value={slots[slot.id] ?? ""}
                maxLength={40}
                placeholder={slot.placeholder}
                onChange={(event) => setSlots({ ...slots, [slot.id]: event.target.value })}
              />
            </label>
          ))}
          <Choices legend="น้ำเสียง" as="chips" options={TONES} value={tone} onChange={(id) => setTone(id as Tone)} />
          {hasEnding && (
            <Choices legend="ลงท้ายว่า" as="chips" options={ENDINGS} value={ending} onChange={(id) => setEnding(id as Ending)} />
          )}
        </div>
      )}

      <Sheet open={showPicture !== null} onOpenChange={(open) => !open && setShowPicture(null)} title="กดค้างที่รูปเพื่อบันทึก">
        {/* A data URL on purpose: chat apps' own browsers can save it with a long press. */}
        {showPicture && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={showPicture} alt={lines.join(" ")} className={styles.picture} data-vaul-no-drag />
        )}
        {showPicture && <a href={showPicture} download={`${tool.name}.png`} className="nx-btn nx-btn--wide">ดาวน์โหลดรูป</a>}
      </Sheet>
    </div>
  );
}
