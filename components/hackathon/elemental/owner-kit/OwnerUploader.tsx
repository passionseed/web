"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import {
  checkOwnerUpload,
  formatFileSize,
  OWNER_SLOT_ACCEPT,
  OWNER_SLOT_LABEL,
  OWNER_UPLOAD_ACCEPT_MEDIA,
  OWNER_UPLOAD_ACCEPT_PDF,
  OWNER_UPLOAD_SLOTS,
  type OwnerUploadSlot,
} from "@/lib/hackathon/elemental/owner-upload";

type Item = {
  id: number;
  file: File;
  /** "rejected" failed the size or type check on pick and is never sent. */
  status: "waiting" | "uploading" | "done" | "error" | "rejected";
  progress: number;
  error?: string;
  /** Picked in the portrait or logo slot: sent with its slot, so the key is marked. */
  slot?: OwnerUploadSlot;
};

/** What each slot asks for, under its name. */
const SLOT_HINT: Record<OwnerUploadSlot, string> = {
  portrait: "1 รูป หน้าตรง ครึ่งตัว พื้นหลังเรียบ ไว้ใส่ใต้คลิปของคุณ",
  logo: "ไฟล์ PNG พื้นใสดีที่สุด ไว้แท็กองค์กรในโพสต์",
};

/** The line under a slot's name: what's happening to its file, or what to send. */
function slotStatus(slot: OwnerUploadSlot, item: Item | undefined, sentUrl: string | null): string {
  if (!item) return sentUrl ? "ได้รับแล้ว" : SLOT_HINT[slot];
  switch (item.status) {
    case "done":
      return "ได้รับแล้ว";
    case "rejected":
    case "error":
      return item.error ?? "ส่งไม่ได้";
    case "uploading":
      return `กำลังส่ง ${Math.round(item.progress * 100)}%`;
    default:
      return `${item.file.name} รอกดอัปโหลด`;
  }
}

/** A browser can draw these; HEIC and PDF show the file name instead. */
const DRAWABLE = /\.(jpe?g|png|webp)$/i;

/** What this device has already sent on this link, kept in localStorage so a reopened link shows it. */
type Receipt = { sent: { name: string; size: number; at: string }[]; unfinished: boolean };

const RULE = "1px solid rgba(243,239,230,0.28)";
/** Abort a PUT when no bytes move for this long, so a dead 4G connection doesn't freeze the bar forever. */
const STALL_MS = 45_000;

const receiptKey = (signature: string) => `elemental-owner-kit:${signature}`;

function readReceipt(signature: string): Receipt {
  try {
    const raw = window.localStorage.getItem(receiptKey(signature));
    const parsed = raw ? (JSON.parse(raw) as Partial<Receipt>) : null;
    return { sent: Array.isArray(parsed?.sent) ? parsed.sent : [], unfinished: parsed?.unfinished === true };
  } catch {
    return { sent: [], unfinished: false };
  }
}

function writeReceipt(signature: string, receipt: Receipt) {
  try {
    window.localStorage.setItem(receiptKey(signature), JSON.stringify(receipt));
  } catch {
    // Private mode or storage blocked: the receipt is a convenience only.
  }
}

/** A short Thai date ("28 พ.ย.") for a receipt line. */
function shortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
  } catch {
    return "";
  }
}

function put(url: string, file: File, contentType: string, onProgress: (loaded: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let last = Date.now();
    const stall = window.setInterval(() => {
      if (Date.now() - last > STALL_MS) {
        window.clearInterval(stall);
        xhr.abort();
        reject(new Error("เน็ตค้าง ไฟล์ไม่ขยับ ลองอีกครั้ง ถ้ามี Wi-Fi ใช้ Wi-Fi"));
      }
    }, 5_000);
    const finish = (fn: () => void) => {
      window.clearInterval(stall);
      fn();
    };
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => {
      last = Date.now();
      onProgress(e.loaded);
    };
    xhr.onload = () =>
      finish(() => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`อัปโหลดไม่สำเร็จ (${xhr.status}) ลองอีกครั้ง`))));
    xhr.onerror = () => finish(() => reject(new Error("เน็ตหลุดระหว่างอัปโหลด ลองอีกครั้ง")));
    xhr.send(file);
  });
}

/** Keep the screen on while uploading, where the browser allows it. */
async function holdScreen(): Promise<{ release: () => Promise<void> } | null> {
  try {
    if ("wakeLock" in navigator) return await navigator.wakeLock.request("screen");
  } catch {
    // Not allowed here (in-app browsers, low battery): the copy already asks to keep the screen on.
  }
  return null;
}

/** Share the link with whoever films, or copy it. */
function ShareLink() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ url });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("คัดลอกลิงก์นี้", url);
    }
  };
  return (
    <div className="flex flex-col gap-3 pb-6 sm:flex-row sm:items-center sm:justify-between" style={{ borderBottom: RULE }}>
      <p className="text-[17px] leading-[1.55]" style={{ fontWeight: 300 }}>
        ส่งต่อลิงก์นี้ให้คนที่ถ่ายได้เลย ไฟล์จะถึงทีมงานโดยตรง
      </p>
      <button
        type="button"
        onClick={share}
        className="min-h-[44px] flex-none px-4 py-2 text-[17px]"
        style={{ border: `1px solid ${EL.cream}`, color: EL.cream, fontWeight: 400 }}
      >
        {copied ? "คัดลอกแล้ว" : "ส่งต่อลิงก์"}
      </button>
    </div>
  );
}

/**
 * One named photo: the portrait or the logo. Picking replaces the one waiting
 * in this slot; once one has arrived it shows a small preview and "เปลี่ยน".
 */
function SlotPicker({
  slot,
  item,
  sentUrl,
  busy,
  onPick,
}: {
  slot: OwnerUploadSlot;
  /** The file picked in this slot on this page, if any. */
  item: Item | undefined;
  /** The newest file already in the bucket for this slot. */
  sentUrl: string | null;
  busy: boolean;
  onPick: (slot: OwnerUploadSlot, file: File) => void;
}) {
  const local = useMemo(() => (item && DRAWABLE.test(item.file.name) ? URL.createObjectURL(item.file) : null), [item]);
  useEffect(() => () => (local ? URL.revokeObjectURL(local) : undefined), [local]);
  const preview = local ?? (sentUrl && DRAWABLE.test(sentUrl) ? sentUrl : null);
  const sent = item?.status === "done" || (!item && Boolean(sentUrl));
  const status = slotStatus(slot, item, sentUrl);
  const bad = item?.status === "rejected" || item?.status === "error";

  return (
    <div className="flex items-center gap-4 py-3" style={{ borderTop: RULE }} data-owner-slot={slot}>
      <div
        className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden"
        style={{ border: preview ? "none" : "1px dashed rgba(243,239,230,0.45)", background: slot === "logo" && preview ? EL.cream : "transparent" }}
        aria-hidden="true"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob or a bucket file, no optimiser
          <img src={preview} alt="" className={slot === "logo" ? "h-full w-full object-contain p-1" : "h-full w-full object-cover"} />
        ) : (
          <span style={{ fontSize: 13, fontFamily: EL_FONT.mono, color: EL.creamSoft }}>{sent ? "✓" : slot === "logo" ? "LOGO" : "รูป"}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[18px] leading-[1.4]" style={{ fontWeight: 400 }}>
          {OWNER_SLOT_LABEL[slot]} {sent && <span style={{ color: EL.toxicCyan }}>✓</span>}
        </p>
        <p className="mt-0.5 break-words text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: bad ? EL.flame : sent ? EL.toxicCyan : EL.creamSoft }}>
          {status}
        </p>
      </div>
      <label
        className={`flex min-h-[44px] flex-none cursor-pointer items-center px-4 text-[17px] focus-within:outline focus-within:outline-2 ${busy ? "opacity-40" : ""}`}
        style={{ border: `1px solid ${EL.cream}`, color: EL.cream, fontWeight: 400, outlineColor: EL.cream }}
      >
        {sent || item ? "เปลี่ยน" : "เลือกรูป"}
        <input
          type="file"
          accept={OWNER_SLOT_ACCEPT[slot]}
          className="sr-only"
          disabled={busy}
          aria-label={`เลือก${OWNER_SLOT_LABEL[slot]}`}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(slot, file);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

/**
 * The owner kit's upload form. Each file goes straight from the phone to B2
 * on a presigned PUT from /api/hackathon/elemental/owner-upload, one at a
 * time, with a progress bar. A typed note goes up first as notes.txt through
 * the same flow, so the team's Discord ping lists it. The portrait and logo
 * have their own pickers (SlotPicker) and go up in the same run.
 *
 * `slots`: "with" shows the clip picker and the two photo slots (the kit),
 * "none" only the clip picker, "only" just the photo slots (the owner home
 * gives them their own checklist item).
 */
export function OwnerUploader({
  org,
  element,
  signature,
  due,
  onUploaded,
  slots = "with",
  sentSlots = {},
}: {
  org: string;
  element: OwnerElement | null;
  signature: string;
  due: string;
  /** Told the keys that arrived after each run, so a status line above can count them. */
  onUploaded?: (keys: string[]) => void;
  slots?: "with" | "none" | "only";
  /** The public URL of the newest portrait and logo already sent, to show them as done. */
  sentSlots?: Partial<Record<OwnerUploadSlot, string>>;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState("");
  const [minors, setMinors] = useState(false);
  const [consent, setConsent] = useState(false);
  const [consentNudge, setConsentNudge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ranOnce, setRanOnce] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>({ sent: [], unfinished: false });
  const nextId = useRef(1);
  const consentRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Read after mount: localStorage isn't there during server render.
    setReceipt(readReceipt(signature));
  }, [signature]);

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const update = (id: number, patch: Partial<Item>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  const remove = (id: number) => setItems((list) => list.filter((it) => it.id !== id));

  /** A slot holds one file: a new pick replaces one not yet sent. */
  const pickSlot = (slot: OwnerUploadSlot, file: File) => {
    const check = checkOwnerUpload({ fileName: file.name, fileType: file.type, fileSize: file.size, slot });
    const item: Item = check.ok
      ? { id: nextId.current++, file, status: "waiting", progress: 0, slot }
      : { id: nextId.current++, file, status: "rejected", progress: 0, error: check.error, slot };
    setItems((list) => [...list.filter((it) => it.slot !== slot || it.status === "done" || it.status === "uploading"), item]);
  };
  /** The newest pick in each slot, for its row. */
  const slotItem = (slot: OwnerUploadSlot) => [...items].reverse().find((it) => it.slot === slot);

  const add = (files: FileList | null) => {
    if (!files) return;
    const added: Item[] = Array.from(files).map((file) => {
      const check = checkOwnerUpload({ fileName: file.name, fileType: file.type, fileSize: file.size });
      return check.ok
        ? { id: nextId.current++, file, status: "waiting", progress: 0 }
        : { id: nextId.current++, file, status: "rejected", progress: 0, error: check.error };
    });
    setItems((list) => [...list, ...added]);
  };

  const pendingFiles = items.filter((i) => i.status === "waiting" || i.status === "error");
  const failed = items.filter((i) => i.status === "error").length;
  const done = items.filter((i) => i.status === "done").length;
  const hasNote = note.trim().length > 0;
  const toSend = pendingFiles.length + (hasNote ? 1 : 0);

  const start = async () => {
    if (busy || toSend === 0) return;
    if (!consent) {
      setConsentNudge(true);
      consentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      consentRef.current?.focus({ preventScroll: true });
      return;
    }

    const queue = [...pendingFiles];
    if (hasNote) {
      // A BOM so a browser opens the Thai text as UTF-8.
      const file = new File(["\uFEFF" + note.trim() + "\n"], "notes.txt", { type: "text/plain" });
      const noteItem: Item = { id: nextId.current++, file, status: "waiting", progress: 0 };
      queue.unshift(noteItem);
      setItems((list) => [noteItem, ...list]);
      setNote("");
    }

    setBusy(true);
    setRanOnce(true);
    const lock = await holdScreen();
    let current = readReceipt(signature);
    writeReceipt(signature, { ...current, unfinished: true });
    const uploaded: string[] = [];

    for (const it of queue) {
      update(it.id, { status: "uploading", progress: 0, error: undefined });
      try {
        let res: Response;
        try {
          res = await fetch("/api/hackathon/elemental/owner-upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ o: org, el: element, s: signature, fileName: it.file.name, fileType: it.file.type, fileSize: it.file.size, slot: it.slot }),
          });
        } catch {
          throw new Error("เน็ตหลุด ลองอีกครั้ง");
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "อัปโหลดไม่สำเร็จ ลองอีกครั้ง");
        await put(data.uploadUrl, it.file, data.contentType, (loaded) => update(it.id, { progress: Math.min(1, loaded / it.file.size) }));
        update(it.id, { status: "done", progress: 1 });
        uploaded.push(data.key);
        current = { ...current, sent: [...current.sent, { name: it.file.name, size: it.file.size, at: new Date().toISOString() }] };
        writeReceipt(signature, { ...current, unfinished: true });
      } catch (error) {
        update(it.id, { status: "error", error: error instanceof Error ? error.message : "อัปโหลดไม่สำเร็จ ลองอีกครั้ง" });
      }
    }

    writeReceipt(signature, { ...current, unfinished: false });
    await lock?.release().catch(() => {});
    setBusy(false);
    if (uploaded.length > 0) onUploaded?.(uploaded);
    // Tell the team on Discord. The owner's files are safe either way, so a failure here stays silent.
    if (uploaded.length > 0) {
      fetch("/api/hackathon/elemental/owner-upload/done", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ o: org, el: element, s: signature, keys: uploaded, minors }),
        keepalive: true,
      }).catch(() => {});
    }
  };

  const label = busy
    ? "กำลังอัปโหลด อย่าเพิ่งปิดหน้านี้"
    : failed > 0 && failed === toSend
      ? `ลองส่ง ${failed} ไฟล์ที่ไม่สำเร็จอีกครั้ง`
      : toSend > 0
        ? pendingFiles.length === 0
          ? "ส่งข้อความ"
          : `อัปโหลด ${toSend} ไฟล์`
        : done > 0
          ? "อัปโหลดครบแล้ว"
          : "อัปโหลด";
  const idle = !busy && toSend === 0;

  return (
    <div style={{ fontFamily: EL_FONT.display }}>
      <ShareLink />

      {(receipt.sent.length > 0 || receipt.unfinished) && done === 0 && !busy && (
        <div className="mt-6 text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          {receipt.sent.length > 0 && (
            <>
              <p style={{ color: EL.toxicCyan }}>ส่งจากเครื่องนี้แล้ว {receipt.sent.length} ไฟล์ ส่งเพิ่มได้</p>
              <ul className="mt-1">
                {receipt.sent.slice(-5).map((f) => (
                  <li key={`${f.name}-${f.at}`} className="truncate">
                    {f.name} ({shortDate(f.at)})
                  </li>
                ))}
              </ul>
            </>
          )}
          {receipt.unfinished && <p className="mt-1" style={{ color: EL.flame }}>ครั้งก่อนอัปโหลดไม่เสร็จ เลือกไฟล์ที่ยังไม่ขึ้นว่าได้รับแล้วอีกครั้ง</p>}
        </div>
      )}

      {slots !== "only" && (
      <>
      <label
        className="mt-6 flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed px-4 py-8 text-center focus-within:outline focus-within:outline-2 focus-within:outline-offset-4"
        style={{ borderColor: "rgba(243,239,230,0.45)", outlineColor: EL.cream }}
      >
        <span style={{ fontSize: 22, fontWeight: 400 }}>เลือกคลิปหรือรูปจากคลังภาพ</span>
        <span style={{ fontSize: 16, fontWeight: 300, color: EL.creamSoft }}>เลือกได้ทีละหลายไฟล์ ไฟล์ละไม่เกิน 2 GB</span>
        <input type="file" multiple accept={OWNER_UPLOAD_ACCEPT_MEDIA} className="sr-only" disabled={busy} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </label>
      <label className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center text-[16px] focus-within:outline focus-within:outline-2" style={{ fontWeight: 300, color: EL.creamSoft, outlineColor: EL.cream }}>
        <span style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>หรือเลือกไฟล์ PDF</span>
        <input type="file" multiple accept={OWNER_UPLOAD_ACCEPT_PDF} className="sr-only" disabled={busy} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </label>
      </>
      )}

      {slots !== "none" && (
        <div className={slots === "only" ? "mt-4" : "mt-6"} style={{ borderBottom: RULE }}>
          {slots === "with" && (
            <p className="pb-2 text-[17px]" style={{ fontWeight: 400 }}>
              รูปคนเล่าและโลโก้
            </p>
          )}
          {OWNER_UPLOAD_SLOTS.map((slot) => (
            <SlotPicker key={slot} slot={slot} item={slotItem(slot)} sentUrl={sentSlots[slot] ?? null} busy={busy} onPick={pickSlot} />
          ))}
        </div>
      )}

      {items.some((it) => !it.slot) && (
        <ul className="mt-3 space-y-3" aria-live="polite">
          {items.filter((it) => !it.slot).map((it) => {
            const removable = !busy && (it.status === "waiting" || it.status === "error" || it.status === "rejected");
            const color = it.status === "error" || it.status === "rejected" ? EL.flame : it.status === "done" ? EL.toxicCyan : EL.creamSoft;
            return (
              <li key={it.id} style={{ borderTop: RULE, paddingTop: 10 }}>
                <div className="flex items-center justify-between gap-3" style={{ fontSize: 17, fontWeight: 300 }}>
                  <span className="min-w-0 truncate">{it.file.name}</span>
                  <span className="flex flex-none items-center gap-1">
                    <span style={{ fontFamily: EL_FONT.mono, fontSize: 13, color }}>
                      {it.status === "done"
                        ? "ได้รับแล้ว"
                        : it.status === "uploading"
                          ? `${formatFileSize(it.progress * it.file.size)} / ${formatFileSize(it.file.size)} · ${Math.round(it.progress * 100)}%`
                          : it.status === "rejected"
                            ? "ส่งไม่ได้"
                            : it.status === "error"
                              ? "ไม่สำเร็จ"
                            : formatFileSize(it.file.size)}
                    </span>
                    {removable && (
                      <button
                        type="button"
                        onClick={() => remove(it.id)}
                        aria-label={`ลบ ${it.file.name}`}
                        className="flex h-11 min-w-[44px] items-center justify-center px-2 text-[16px]"
                        style={{ color: EL.cream, textDecoration: "underline", textUnderlineOffset: 3 }}
                      >
                        ลบ
                      </button>
                    )}
                  </span>
                </div>
                <div
                  className="mt-1 h-1"
                  style={{ background: "rgba(243,239,230,0.18)" }}
                  role="progressbar"
                  aria-label={it.file.name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(it.progress * 100)}
                >
                  <div className="h-full transition-[width]" style={{ width: `${it.progress * 100}%`, background: it.status === "error" ? EL.flame : EL.cream }} />
                </div>
                {it.error && <p className="mt-1" style={{ fontSize: 16, color: EL.flame }}>{it.error}</p>}
              </li>
            );
          })}
        </ul>
      )}

      {slots !== "only" && (
      <>
      <label className="mt-7 block">
        <span className="text-[18px]" style={{ fontWeight: 400 }}>ข้อความถึงทีมงาน</span>{" "}
        <span className="text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>ถ้ามี</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
          rows={3}
          maxLength={4000}
          placeholder="ชื่อและตำแหน่งคนเล่า ลิงก์เพจ หรือเรื่องที่อยากบอก"
          className="mt-2 block w-full px-3 py-2.5 text-[17px] leading-[1.5] placeholder:text-[rgba(243,239,230,0.45)] focus:outline focus:outline-2"
          style={{ background: "rgba(30,28,26,0.6)", border: "1px solid rgba(243,239,230,0.45)", color: EL.cream, fontWeight: 300, outlineColor: EL.cream }}
        />
      </label>

      <label className="mt-5 flex min-h-[44px] cursor-pointer items-start gap-3 py-1" style={{ fontSize: 17, fontWeight: 300, lineHeight: 1.5 }}>
        <input type="checkbox" className="mt-0.5 h-6 w-6 flex-none accent-[#f3efe6]" checked={minors} onChange={(e) => setMinors(e.target.checked)} />
        <span>
          มีเด็กหรือนักเรียนเห็นหน้าในคลิป และผู้ปกครองอนุญาตเป็นลายลักษณ์อักษรแล้ว
          <span className="mt-0.5 block text-[16px]" style={{ color: EL.creamSoft }}>
            ถ่ายรูปใบอนุญาตแล้วอัปโหลดมาพร้อมคลิปได้
          </span>
        </span>
      </label>
      </>
      )}

      <label
        className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3 p-2"
        style={{ fontSize: 17, fontWeight: 300, lineHeight: 1.5, outline: consentNudge && !consent ? `2px solid ${EL.flame}` : "none", outlineOffset: 2, marginLeft: -8, marginRight: -8 }}
      >
        <input
          ref={consentRef}
          type="checkbox"
          className="mt-0.5 h-6 w-6 flex-none accent-[#f3efe6]"
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked);
            if (e.target.checked) setConsentNudge(false);
          }}
        />
        <span>
          อนุญาตให้ PassionSeed ใช้คลิปและรูปเหล่านี้บนเว็บและโซเชียลของ Elemental Hackathon และในห้องเรียนของงาน
          {consentNudge && !consent && (
            <span className="mt-1 block text-[16px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
              ติ๊กอนุญาตก่อนอัปโหลด
            </span>
          )}
        </span>
      </label>

      <p className="mt-5 text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ส่งภายใน {due} ระหว่างอัปโหลด เปิดหน้านี้ค้างไว้ อย่าล็อกจอหรือสลับแอปจนขึ้นว่าได้รับแล้ว ถ้ามี Wi-Fi ใช้ Wi-Fi
      </p>

      <button
        type="button"
        onClick={start}
        disabled={idle || busy}
        aria-busy={busy}
        className={`mt-3 min-h-[56px] w-full px-5 py-4 ${idle ? "opacity-40" : ""}`}
        style={{ background: EL.cream, color: EL.ink, fontSize: 20, fontWeight: 400 }}
      >
        {label}
      </button>

      {ranOnce && !busy && failed > 0 && (
        <p className="mt-3 text-[17px]" style={{ fontWeight: 300, color: EL.flame }}>
          ส่งแล้ว {done} ไฟล์ ไม่สำเร็จ {failed} ไฟล์
        </p>
      )}
      {done > 0 && !busy && toSend === 0 && (
        <p className="mt-4 text-[18px] leading-[1.55]" style={{ fontWeight: 300, color: EL.toxicCyan }}>
          ได้รับครบ {done} ไฟล์แล้ว ขอบคุณมาก มีรูปหรือคลิปเพิ่มส่งที่เดิมได้ทุกเมื่อ
        </p>
      )}
    </div>
  );
}
