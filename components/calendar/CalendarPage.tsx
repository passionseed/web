"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ToolPage } from "@/components/site/ToolPage";
import styles from "@/components/site/tool.module.css";
import { KIND_STYLE, addDays, shortThaiDay, weekStart, type CalendarBlock } from "@/lib/calendar/core";

import { AgendaList } from "./AgendaList";
import { BlockDetails } from "./BlockDetails";
import { BlockForm } from "./BlockForm";
import { useCalendar } from "./useCalendar";
import { WeekView } from "./WeekView";

type Panel = { kind: "add"; date: string; hour?: number } | { kind: "open"; id: string; fresh?: boolean } | { kind: "edit"; id: string } | null;

/** /calendar: the community's week of time blocks. */
export function CalendarPage({ monday, initialBlock }: { monday: string; initialBlock?: string | null }) {
  const [week, setWeek] = useState(monday);
  const calendar = useCalendar(week, addDays(week, 6));
  const [panel, setPanel] = useState<Panel>(initialBlock ? { kind: "open", id: initialBlock } : null);
  const blocks = calendar.blocks ?? [];
  const current = panel && panel.kind !== "add" ? blocks.find((b) => b.id === panel.id) : undefined;

  const show = (next: string) => {
    setWeek(next);
    setPanel(null);
    window.history.replaceState(null, "", `/calendar?week=${next}`);
  };

  return (
    <ToolPage>
        <header className="mb-6 flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className={styles.title}>ปฏิทินชุมชน</h1>
            <p className={styles.lead}>ใครก็เพิ่มได้ กด &quot;ไปด้วย&quot; ให้เพื่อนรู้ว่าเราจะมา</p>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setPanel({ kind: "add", date: week })} className="site-button">
              <Plus className="h-5 w-5" aria-hidden /> เพิ่มนัด
            </button>
            <Link href="/whiteboard" className="site-button-ghost">
              ไวท์บอร์ด
            </Link>
          </div>
        </header>

        <div className="mb-6 flex flex-wrap items-center gap-x-1 gap-y-2 md:mb-3">
          <button type="button" onClick={() => show(addDays(week, -7))} className={`${styles.icon} -ml-3`} aria-label="Previous week">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="font-semibold">
            {shortThaiDay(week)} – {shortThaiDay(addDays(week, 6))}
          </span>
          <button type="button" onClick={() => show(addDays(week, 7))} className={styles.icon} aria-label="Next week">
            <ChevronRight className="h-5 w-5" />
          </button>
          {week !== monday && (
            <button type="button" onClick={() => show(monday)} className="site-link">
              สัปดาห์นี้
            </button>
          )}
          <span className="flex w-full flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--site-secondary)] lg:ml-auto lg:w-auto">
            {Object.values(KIND_STYLE).map((k) => (
              <span key={k.label} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: k.color }} /> {k.label}
              </span>
            ))}
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <div className="hidden md:block">
            <WeekView
              monday={week}
              blocks={blocks}
              onOpen={(b: CalendarBlock) => setPanel({ kind: "open", id: b.id })}
              onAdd={(date, hour) => setPanel({ kind: "add", date, hour })}
            />
          </div>
          <div className="md:hidden">
            <AgendaList calendar={calendar} initialOpen={initialBlock} />
          </div>

          <aside className={`order-first md:order-none ${panel ? "" : "hidden"} md:block`}>
            <div className="sticky top-24 rounded-2xl bg-[var(--site-ink-raised)] p-5">
              {panel?.kind === "add" ? (
                <BlockForm
                  key={`${panel.date}-${panel.hour}`}
                  date={panel.date}
                  rooms={calendar.share.rooms}
                  hour={panel.hour}
                  onSubmit={async (input) => {
                    const id = await calendar.create(input);
                    if (id) {
                      // Show the week the new block is in, opened, with the share nudge.
                      if (weekStart(input.date) !== week) show(weekStart(input.date));
                      setPanel({ kind: "open", id, fresh: true });
                    }
                    // The new block opens in place of the form.
                    return false;
                  }}
                  onCancel={() => setPanel(null)}
                />
              ) : panel?.kind === "edit" && current ? (
                <BlockForm key={current.id} block={current} rooms={calendar.share.rooms} onSubmit={(input) => calendar.update(current.id, input)} onCancel={() => setPanel(null)} />
              ) : current ? (
                <BlockDetails
                  block={current}
                  share={calendar.share}
                  fresh={panel?.kind === "open" && panel.fresh}
                  onJoin={(joined) => void calendar.join(current.id, joined)}
                  onEdit={() => setPanel({ kind: "edit", id: current.id })}
                  onDelete={async () => (await calendar.remove(current.id)) && setPanel(null)}
                />
              ) : (
                <p className={styles.quiet}>กดที่นัดเพื่อดูว่าใครไปบ้าง หรือกดช่องว่างในตารางเพื่อเพิ่มนัดตรงเวลานั้น</p>
              )}
            </div>
          </aside>
        </div>
    </ToolPage>
  );
}
