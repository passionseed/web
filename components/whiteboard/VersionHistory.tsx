"use client";

import { CaptureUpdateAction, restoreElements } from "@excalidraw/excalidraw";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { format } from "date-fns";
import { Copy, History, Loader2, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import type { WhiteboardVersion } from "@/lib/supabase/whiteboards";
import { restoreVersion } from "@/lib/whiteboard/core";

import { ago } from "./ago";
import { openInNewTab } from "./browser";
import { boardApi, boardThumbnail } from "./useWhiteboardSync";

type Props = {
  api: ExcalidrawImperativeAPI;
  boardId: string;
  editable: boolean;
  saveNow: () => Promise<boolean>;
  refreshFiles: () => void;
  onVersionSaved: () => void;
  onVersionsChanged: (fn: () => void) => () => void;
  nameOf: (userId: string) => string;
};

/**
 * Named versions plus automatic snapshots. Restoring is a normal edit, so it
 * syncs to everyone and Ctrl+Z undoes it.
 */
export function VersionHistory({ api, boardId, editable, saveNow, refreshFiles, onVersionSaved, onVersionsChanged, nameOf }: Props) {
  const [versions, setVersions] = useState<WhiteboardVersion[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { versions: list } = await boardApi<{ versions: WhiteboardVersion[] }>(`/api/whiteboards/${boardId}/versions`);
      setVersions(list);
      setFailed(false);
    } catch {
      setFailed(true);
      setVersions((v) => v ?? []);
    }
  }, [boardId]);

  useEffect(() => {
    void load();
    return onVersionsChanged(() => void load());
  }, [load, onVersionsChanged]);

  const saveVersion = async () => {
    const name = label.trim() || format(new Date(), "d MMM, HH:mm");
    setBusy("save");
    try {
      if (!(await saveNow())) throw new Error("Could not save the latest changes");
      const thumbnail = await boardThumbnail(api, boardId).catch(() => undefined);
      await boardApi(`/api/whiteboards/${boardId}/versions`, {
        method: "POST",
        body: JSON.stringify({ label: name, ...(thumbnail ? { thumbnail } : {}) }),
      });
      setLabel("");
      toast.success(`บันทึกเวอร์ชัน "${name}" แล้ว`);
      onVersionSaved();
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save version");
    } finally {
      setBusy(null);
    }
  };

  const restore = async (v: WhiteboardVersion) => {
    if (!window.confirm("ย้อนบอร์ดกลับไปเวอร์ชันนี้? ทุกคนจะเห็นทันที (กด Ctrl+Z เพื่อย้อนกลับได้)")) return;
    setBusy(v.id);
    try {
      const { elements } = await boardApi<{ elements: unknown[] }>(`/api/whiteboards/${boardId}/versions/${v.id}`);
      const snapshot = restoreElements(elements as never, null) as readonly OrderedExcalidrawElement[];
      const next = restoreVersion(api.getSceneElementsIncludingDeleted(), snapshot);
      api.updateScene({ elements: next, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
      refreshFiles();
      toast.success("ย้อนกลับแล้ว · Restored");
    } catch {
      toast.error("ย้อนกลับไม่สำเร็จ · Could not restore");
    } finally {
      setBusy(null);
    }
  };

  const copy = async (v: WhiteboardVersion) => {
    setBusy(`copy-${v.id}`);
    try {
      await openInNewTab(async () => {
        const { id } = await boardApi<{ id: string }>(`/api/whiteboards/${boardId}/duplicate`, {
          method: "POST",
          body: JSON.stringify({ versionId: v.id }),
        });
        return `/whiteboard/${id}`;
      });
    } catch {
      toast.error("คัดลอกไม่สำเร็จ · Could not copy");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      {editable && (
        <form
          className="wb-version-form flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void saveVersion();
          }}
        >
          <input
            value={label}
            maxLength={120}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label="ชื่อเวอร์ชัน · Version name"
            placeholder="ชื่อเวอร์ชัน"
            className="wb-input min-h-9 min-w-0 flex-1 px-2 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={busy === "save"}
            className="wb-btn wb-btn--solid shrink-0 px-3 text-sm font-medium disabled:opacity-50"
          >
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : "บันทึก"}
          </button>
        </form>
      )}
      <p className="wb-soft text-xs">บันทึกอัตโนมัติทุกครั้งที่แก้ และเก็บเวอร์ชันย้อนหลังให้ทุก 30 นาที</p>

      {versions === null ? (
        <p role="status" className="wb-soft flex items-center justify-center gap-2 py-6 text-sm">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
          กำลังโหลดประวัติ
        </p>
      ) : failed && versions.length === 0 ? (
        <div role="alert" className="py-6 text-center text-sm">
          <p className="wb-soft mb-2">โหลดประวัติไม่ได้</p>
          <button type="button" onClick={() => void load()} className="wb-btn px-3 py-1.5 text-sm font-medium">
            ลองอีกครั้ง
          </button>
        </div>
      ) : versions.length === 0 ? (
        <p className="wb-soft py-6 text-center text-sm">
          <History className="mx-auto mb-2 h-6 w-6" />
          ยังไม่มีเวอร์ชันเก่า
        </p>
      ) : (
        <ul className="space-y-2">
          {versions.map((v) => (
            <li key={v.id} className="wb-tile overflow-hidden" aria-busy={busy === v.id || busy === `copy-${v.id}`}>
              {v.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.thumbnail} alt="" className="h-24 w-full object-contain" style={{ background: "var(--wb-paper)" }} />
              )}
              <div className="flex items-center gap-1 p-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{v.label ?? "บันทึกอัตโนมัติ · Autosave"}</p>
                  <p className="wb-soft text-xs" title={format(new Date(v.createdAt), "PPpp")}>
                    {ago(v.createdAt)}
                    {v.createdBy && nameOf(v.createdBy) !== "Someone" ? ` · ${nameOf(v.createdBy)}` : ""}
                  </p>
                </div>
                {editable && (
                  <button
                    type="button"
                    title="ย้อนกลับไปเวอร์ชันนี้ · Restore"
                    aria-label="ย้อนกลับไปเวอร์ชันนี้ · Restore"
                    disabled={busy !== null}
                    onClick={() => void restore(v)}
                    className="wb-window__btn"
                  >
                    {busy === v.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                  </button>
                )}
                <button
                  type="button"
                  title="คัดลอกเป็นบอร์ดใหม่ · Copy to a new board"
                  aria-label="คัดลอกเป็นบอร์ดใหม่ · Copy to a new board"
                  disabled={busy !== null}
                  onClick={() => void copy(v)}
                  className="wb-window__btn"
                >
                  {busy === `copy-${v.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
