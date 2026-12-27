"use client";

import { CalendarDays, Copy, Loader2, MoreHorizontal, Pencil, PenLine, Plus, Search, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ToolPage, toolDialogClass } from "@/components/site/ToolPage";
import styles from "@/components/site/tool.module.css";
import type { WhiteboardSummary } from "@/lib/supabase/whiteboards";
import { TEMPLATES, type TemplateId } from "@/lib/whiteboard/templates";

import { ago } from "./ago";

type Filter = "all" | "mine" | "shared";
type Sort = "recent" | "name";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "mine", label: "ของฉัน" },
  { id: "shared", label: "แชร์กับฉัน" },
];

async function call<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Something went wrong");
  return body as T;
}

/** The signed-in person's boards: their own and ones friends shared. */
export function WhiteboardList({ boards: initial }: { boards: WhiteboardSummary[] }) {
  const router = useRouter();
  // The editor is a big chunk; fetch it while the person picks a board so opening one starts warm.
  useEffect(() => {
    const warm = () => void import("./WhiteboardCanvas");
    const idle = (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(warm);
    else setTimeout(warm, 500);
  }, []);
  const [boards, setBoards] = useState(initial);
  const [creating, setCreating] = useState<string | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [renaming, setRenaming] = useState<WhiteboardSummary | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boards
      .filter((b) => (filter === "mine" ? b.role === "owner" : filter === "shared" ? b.role !== "owner" : true))
      .filter((b) => !q || b.title.toLowerCase().includes(q) || b.ownerName.toLowerCase().includes(q))
      .sort((a, b) => (sort === "name" ? a.title.localeCompare(b.title, "th") : b.updatedAt.localeCompare(a.updatedAt)));
  }, [boards, filter, query, sort]);

  const create = async (template?: TemplateId) => {
    setCreating(template ?? "blank");
    try {
      const name = template ? TEMPLATES.find((t) => t.id === template)?.name.split(" · ")[0] : undefined;
      const { id } = await call<{ id: string }>("/api/whiteboards", {
        method: "POST",
        body: JSON.stringify(name ? { title: name } : {}),
      });
      router.push(template ? `/whiteboard/${id}?template=${template}` : `/whiteboard/${id}`);
    } catch {
      toast.error("สร้างบอร์ดไม่สำเร็จ · Could not create a board");
      setCreating(null);
    }
  };

  const duplicate = async (board: WhiteboardSummary) => {
    try {
      const { id } = await call<{ id: string }>(`/api/whiteboards/${board.id}/duplicate`, { method: "POST", body: "{}" });
      setBoards((list) => [
        { ...board, id, title: `${board.title} (copy)`, role: "owner", ownerName: "You", updatedAt: new Date().toISOString() },
        ...list,
      ]);
      toast.success("ทำสำเนาแล้ว · Copied");
    } catch {
      toast.error("คัดลอกไม่สำเร็จ · Could not copy");
    }
  };

  const remove = async (board: WhiteboardSummary) => {
    const owner = board.role === "owner";
    if (!window.confirm(owner ? `ลบ "${board.title}" สำหรับทุกคน?` : `ออกจาก "${board.title}"?`)) return;
    try {
      await call(`/api/whiteboards/${board.id}`, { method: "DELETE" });
      setBoards((list) => list.filter((b) => b.id !== board.id));
    } catch {
      toast.error("ไม่สำเร็จ ลองอีกครั้ง · Try again");
    }
  };

  const rename = async (board: WhiteboardSummary, title: string) => {
    setRenaming(null);
    if (!title.trim() || title === board.title) return;
    try {
      await call(`/api/whiteboards/${board.id}`, { method: "PATCH", body: JSON.stringify({ title: title.trim() }) });
      setBoards((list) => list.map((b) => (b.id === board.id ? { ...b, title: title.trim() } : b)));
    } catch {
      toast.error("เปลี่ยนชื่อไม่สำเร็จ · Could not rename");
    }
  };

  return (
    <ToolPage>
        <header className="mb-7 flex flex-wrap items-end justify-between gap-5">
          <h1 className={styles.title}>ไวท์บอร์ด</h1>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void create()} disabled={creating !== null} className="site-button">
              {creating === "blank" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
              บอร์ดใหม่
            </button>
            <button type="button" onClick={() => setGalleryOpen(true)} className="site-button-ghost">
              จากเทมเพลต
            </button>
            <Link href="/calendar" className="site-button-ghost">
              <CalendarDays className="h-4 w-4" aria-hidden /> ปฏิทิน
            </Link>
          </div>
        </header>

        {boards.length > 0 && (
          <div className="mb-7 flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-auto sm:min-w-56 sm:flex-1">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--site-muted)]" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาบอร์ด · Search"
                aria-label="ค้นหาบอร์ด · Search"
                className={`${styles.input} !pl-11`}
              />
            </div>
            <div className="flex gap-2">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className="site-chip">
                  {f.label}
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              aria-label="Sort"
              className={`${styles.input} !w-auto`}
            >
              <option value="recent">แก้ล่าสุด · Recent</option>
              <option value="name">ชื่อ · Name</option>
            </select>
          </div>
        )}

        {boards.length === 0 ? (
          <EmptyState onTemplate={(id) => void create(id)} creating={creating} />
        ) : visible.length === 0 ? (
          <p className={`${styles.quiet} py-16 text-center`}>ไม่เจอบอร์ดที่ค้นหา</p>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-3">
            {visible.map((board) => (
              <li key={board.id}>
                <Link href={`/whiteboard/${board.id}`} className="block transition-transform duration-200 active:scale-[0.98]" tabIndex={-1} aria-hidden>
                  <div className={`aspect-[16/10] w-full overflow-hidden rounded-xl sm:rounded-2xl ${board.thumbnail ? "bg-[#f8f7f4]" : "bg-[var(--site-ink-raised)]"}`}>
                    {board.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={board.thumbnail} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[var(--site-muted)]">
                        <PenLine className="h-7 w-7" />
                      </div>
                    )}
                  </div>
                </Link>
                <div className="mt-2 flex items-start">
                  <Link href={`/whiteboard/${board.id}`} className="min-w-0 flex-1 py-1">
                    <p className="truncate font-semibold">{board.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-[var(--site-muted)]">
                      {board.role !== "owner" && <Users className="h-3 w-3" />}
                      {board.role === "owner" ? "ของคุณ" : `จาก ${board.ownerName}`}
                      <span aria-hidden>·</span>
                      {ago(board.updatedAt)}
                    </p>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label="Board options" className={`${styles.icon} -mr-2`}>
                      <MoreHorizontal className="h-5 w-5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-2xl border-0 bg-[#14141c] p-2 text-[#f5f5f7] [&_[role=menuitem]:focus]:bg-[#252630] [&_[role=menuitem]:focus]:text-[#f5f5f7] [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:rounded-[10px] [&_[role=menuitem]]:text-[15px]">
                      {board.role === "owner" && (
                        <DropdownMenuItem onSelect={() => setRenaming(board)}>
                          <Pencil className="mr-2 h-4 w-4" /> เปลี่ยนชื่อ · Rename
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={() => void duplicate(board)}>
                        <Copy className="mr-2 h-4 w-4" /> ทำสำเนา · Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => void remove(board)} className="text-[#ff9d9d]">
                        <Trash2 className="mr-2 h-4 w-4" />
                        {board.role === "owner" ? "ลบบอร์ด · Delete" : "ออกจากบอร์ด · Leave"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            ))}
          </ul>
        )}

      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className={`${toolDialogClass} max-w-3xl`}>
          <DialogHeader>
            <DialogTitle className={styles.subtitle}>เริ่มจากเทมเพลต · Templates</DialogTitle>
          </DialogHeader>
          <TemplateGrid onPick={(id) => void create(id)} creating={creating} />
        </DialogContent>
      </Dialog>

      <Dialog open={renaming !== null} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent className={`${toolDialogClass} max-w-sm`}>
          <DialogHeader>
            <DialogTitle className={styles.subtitle}>เปลี่ยนชื่อบอร์ด</DialogTitle>
          </DialogHeader>
          {renaming && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void rename(renaming, new FormData(e.currentTarget).get("title") as string);
              }}
              className="flex gap-2"
            >
              <input
                name="title"
                autoFocus
                defaultValue={renaming.title}
                maxLength={120}
                aria-label="เปลี่ยนชื่อบอร์ด"
                className={`${styles.input} !w-auto flex-1`}
              />
              <button type="submit" className="site-button">
                Save
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </ToolPage>
  );
}

function TemplateGrid({ onPick, creating }: { onPick: (id: TemplateId) => void; creating: string | null }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {TEMPLATES.map((t) => (
        <button
          key={t.id}
          type="button"
          disabled={creating !== null}
          onClick={() => onPick(t.id)}
          className={`${styles.choice} rounded-2xl`}
        >
          <span className="w-8 shrink-0 text-2xl">{creating === t.id ? <Loader2 className="h-6 w-6 animate-spin" /> : t.emoji}</span>
          <span className="min-w-0">
            <span className="block font-semibold">{t.name}</span>
            <span className="block text-sm text-[var(--site-secondary)]">{t.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function EmptyState({
  onTemplate,
  creating,
}: {
  onTemplate: (id: TemplateId) => void;
  creating: string | null;
}) {
  return (
    <div>
      <p className={styles.subtitle}>เริ่มบอร์ดแรกของคุณ</p>
      <p className={styles.lead}>แล้วส่งลิงก์ให้เพื่อนมาวาดด้วยกัน</p>
      <div className={styles.section}>
        <p className={`${styles.quiet} mb-3`}>หรือเริ่มจากเทมเพลต</p>
        <TemplateGrid onPick={onTemplate} creating={creating} />
      </div>
    </div>
  );
}
