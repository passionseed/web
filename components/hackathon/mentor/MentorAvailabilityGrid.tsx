"use client";

import { useRef, useState, useCallback, useEffect } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const DAY_SHORT = ["M", "T", "W", "T", "F", "S", "S"];

type Slot = { day_of_week: number; hour: number; minute: number };

type Look = "classic" | "elemental";

type Props = {
  slots: Slot[];
  onChange: (slots: Slot[]) => void;
  /** "classic" is the first edition's blue glass; "elemental" is the owner pages' cream on char. */
  look?: Look;
};

type Paint = { background: string; border: string; boxShadow?: string };

const CREAM = "243,239,230";

/** Every colour and size the grid draws with, per look. The drag logic is shared. */
const LOOKS: Record<
  Look,
  {
    font: string;
    round: string;
    muted: string;
    dim: string;
    timeMajor: string;
    timeHover: string;
    hintSize: string;
    buttonSize: string;
    daySize: string;
    toggleSize: string;
    timeSize: string;
    legendSize: string;
    cellHeight: string;
    timeColumn: string;
    clear: Paint & { color: string };
    preset: Paint & { color: string };
    dayOn: Paint & { color: string };
    dayOff: Paint & { color: string };
    idle: Paint;
    hover: Paint;
    active: Paint;
    preview: Paint;
    remove: Paint;
    dot: string;
    dotRemove: string;
    dotPreview: string;
  }
> = {
  classic: {
    font: "font-[family-name:var(--font-mitr)]",
    round: "rounded-sm",
    muted: "#5a7a94",
    dim: "#2a4a64",
    timeMajor: "#3a5a74",
    timeHover: "hover:text-[#91C4E3]",
    hintSize: "text-xs",
    buttonSize: "text-xs px-3 py-1 rounded-lg",
    daySize: "text-[10px]",
    toggleSize: "text-[9px] py-0.5",
    timeSize: "text-[10px]",
    legendSize: "text-[10px]",
    cellHeight: "h-5",
    timeColumn: "48px",
    clear: { background: "rgba(74,107,130,0.2)", color: "#5a7a94", border: "1px solid rgba(74,107,130,0.3)" },
    preset: { background: "rgba(145,196,227,0.12)", color: "#91C4E3", border: "1px solid rgba(145,196,227,0.25)" },
    dayOn: { background: "rgba(145,196,227,0.18)", color: "#91C4E3", border: "1px solid rgba(145,196,227,0.35)" },
    dayOff: { background: "rgba(13,18,25,0.8)", color: "#2a4a64", border: "1px solid rgba(74,107,130,0.15)" },
    idle: { background: "rgba(13,18,25,0.8)", border: "1px solid rgba(74,107,130,0.15)" },
    hover: { background: "rgba(74,107,130,0.25)", border: "1px solid rgba(74,107,130,0.3)", boxShadow: "0 0 6px rgba(74,107,130,0.15)" },
    active: { background: "rgba(145,196,227,0.22)", border: "1px solid rgba(145,196,227,0.45)", boxShadow: "0 0 8px rgba(145,196,227,0.2)" },
    preview: { background: "rgba(145,196,227,0.12)", border: "1px dashed rgba(145,196,227,0.4)" },
    remove: { background: "rgba(255,100,100,0.15)", border: "1px solid rgba(255,100,100,0.3)" },
    dot: "#91C4E3",
    dotRemove: "#ff8888",
    dotPreview: "rgba(145,196,227,0.6)",
  },
  elemental: {
    font: "",
    round: "",
    muted: `rgba(${CREAM},0.72)`,
    dim: `rgba(${CREAM},0.5)`,
    timeMajor: `rgba(${CREAM},0.72)`,
    timeHover: "hover:text-[#f3efe6]",
    hintSize: "text-[15px]",
    buttonSize: "text-[15px] px-3 min-h-[40px]",
    daySize: "text-[13px]",
    toggleSize: "text-[11px] py-1",
    timeSize: "text-[12px]",
    legendSize: "text-[14px]",
    cellHeight: "h-6",
    timeColumn: "52px",
    clear: { background: "transparent", color: `rgba(${CREAM},0.72)`, border: `1px solid rgba(${CREAM},0.35)` },
    preset: { background: "transparent", color: "#f3efe6", border: `1px solid rgba(${CREAM},0.6)` },
    dayOn: { background: "#f3efe6", color: "#1d211f", border: "1px solid #f3efe6" },
    dayOff: { background: "transparent", color: `rgba(${CREAM},0.5)`, border: `1px solid rgba(${CREAM},0.2)` },
    idle: { background: "rgba(30,28,26,0.6)", border: `1px solid rgba(${CREAM},0.14)` },
    hover: { background: `rgba(${CREAM},0.16)`, border: `1px solid rgba(${CREAM},0.4)` },
    active: { background: "#f3efe6", border: "1px solid #f3efe6" },
    preview: { background: `rgba(${CREAM},0.18)`, border: `1px dashed rgba(${CREAM},0.7)` },
    remove: { background: "rgba(236,100,36,0.28)", border: "1px solid #ec6424" },
    dot: "#1d211f",
    dotRemove: "#f99a3a",
    dotPreview: `rgba(${CREAM},0.7)`,
  },
};

function slotKey(day: number, hour: number, minute: number) {
  return `${day}-${hour}-${minute}`;
}

function parseSlotKey(key: string) {
  const [day, hour, minute] = key.split("-").map(Number);
  return { day, hour, minute };
}

function isActive(slots: Slot[], day: number, hour: number, minute: number): boolean {
  return slots.some((s) => s.day_of_week === day && s.hour === hour && (s.minute ?? 0) === minute);
}

function toggle(slots: Slot[], day: number, hour: number, minute: number): Slot[] {
  if (isActive(slots, day, hour, minute)) {
    return slots.filter((s) => !(s.day_of_week === day && s.hour === hour && (s.minute ?? 0) === minute));
  }
  return [...slots, { day_of_week: day, hour, minute }];
}

export default function MentorAvailabilityGrid({ slots, onChange, look = "classic" }: Props) {
  const L = LOOKS[look];
  const gridRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<"add" | "remove" | null>(null);
  const [dragStart, setDragStart] = useState<string | null>(null);
  const [dragEnd, setDragEnd] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [touchDragging, setTouchDragging] = useState(false);
  const [collapsedDays, setCollapsedDays] = useState<Set<number>>(new Set());

  const allSlotKeys = new Set(slots.map((s) => slotKey(s.day_of_week, s.hour, s.minute)));

  const getDragSelection = useCallback(() => {
    if (!dragStart || !dragEnd) return new Set<string>();
    const start = parseSlotKey(dragStart);
    const end = parseSlotKey(dragEnd);
    const minDay = Math.min(start.day, end.day);
    const maxDay = Math.max(start.day, end.day);
    const startTime = start.hour * 60 + start.minute;
    const endTime = end.hour * 60 + end.minute;
    const minTime = Math.min(startTime, endTime);
    const maxTime = Math.max(startTime, endTime);
    const selected = new Set<string>();
    for (let day = minDay; day <= maxDay; day++) {
      for (let hour = 0; hour < 24; hour++) {
        for (const minute of [0, 30]) {
          const time = hour * 60 + minute;
          if (time >= minTime && time <= maxTime) {
            selected.add(slotKey(day, hour, minute));
          }
        }
      }
    }
    return selected;
  }, [dragStart, dragEnd]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, key: string) => {
      e.preventDefault();
      const { day, hour, minute } = parseSlotKey(key);
      const currentlyActive = isActive(slots, day, hour, minute);
      const mode = currentlyActive ? "remove" : "add";
      setDragMode(mode);
      setDragStart(key);
      setDragEnd(key);
      setIsDragging(true);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [slots]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || !gridRef.current) return;
      const rect = gridRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const colWidth = rect.width / 8;
      const col = Math.floor(x / colWidth);
      if (col < 1 || col > 7) return;
      const day = col - 1;
      const rows = gridRef.current.querySelectorAll<HTMLDivElement>("[data-time-row]");
      for (const row of rows) {
        const rowRect = row.getBoundingClientRect();
        if (e.clientY >= rowRect.top && e.clientY < rowRect.bottom) {
          const key = row.getAttribute("data-time-row");
          if (key) {
            const { hour, minute } = parseSlotKey(key);
            setDragEnd(slotKey(day, hour, minute));
            break;
          }
        }
      }
    },
    [isDragging]
  );

  const handlePointerUp = useCallback(() => {
    if (!isDragging || !dragMode || !dragStart || !dragEnd) {
      setIsDragging(false);
      setDragMode(null);
      setDragStart(null);
      setDragEnd(null);
      return;
    }
    const selection = getDragSelection();
    let newSlots = [...slots];
    if (dragStart === dragEnd) {
      const { day, hour, minute } = parseSlotKey(dragStart);
      newSlots = toggle(newSlots, day, hour, minute);
    } else {
      for (const key of selection) {
        const { day, hour, minute } = parseSlotKey(key);
        const currentlyActive = isActive(newSlots, day, hour, minute);
        if (dragMode === "add" && !currentlyActive) {
          newSlots.push({ day_of_week: day, hour, minute });
        } else if (dragMode === "remove" && currentlyActive) {
          newSlots = newSlots.filter(
            (s) => !(s.day_of_week === day && s.hour === hour && (s.minute ?? 0) === minute)
          );
        }
      }
    }
    onChange(newSlots);
    setIsDragging(false);
    setDragMode(null);
    setDragStart(null);
    setDragEnd(null);
  }, [isDragging, dragMode, dragStart, dragEnd, getDragSelection, slots, onChange]);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent, key: string) => {
      const { day, hour, minute } = parseSlotKey(key);
      const currentlyActive = isActive(slots, day, hour, minute);
      const mode = currentlyActive ? "remove" : "add";
      setDragMode(mode);
      setDragStart(key);
      setDragEnd(key);
      setTouchDragging(true);
      setIsDragging(true);
    },
    [slots]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!touchDragging || !gridRef.current) return;
      const touch = e.touches[0];
      const rect = gridRef.current.getBoundingClientRect();
      const x = touch.clientX - rect.left;
      const y = touch.clientY - rect.top;
      const colWidth = rect.width / 8;
      const col = Math.floor(x / colWidth);
      if (col < 1 || col > 7) return;
      const day = col - 1;
      const rows = gridRef.current.querySelectorAll<HTMLDivElement>("[data-time-row]");
      for (const row of rows) {
        const rowRect = row.getBoundingClientRect();
        if (touch.clientY >= rowRect.top && touch.clientY < rowRect.bottom) {
          const key = row.getAttribute("data-time-row");
          if (key) {
            const { hour, minute } = parseSlotKey(key);
            setDragEnd(slotKey(day, hour, minute));
            break;
          }
        }
      }
    },
    [touchDragging]
  );

  const handleTouchEnd = useCallback(() => {
    if (!isDragging || !dragMode || !dragStart || !dragEnd) {
      setTouchDragging(false);
      setIsDragging(false);
      setDragMode(null);
      setDragStart(null);
      setDragEnd(null);
      return;
    }
    const selection = getDragSelection();
    let newSlots = [...slots];
    if (dragStart === dragEnd) {
      const { day, hour, minute } = parseSlotKey(dragStart);
      newSlots = toggle(newSlots, day, hour, minute);
    } else {
      for (const key of selection) {
        const { day, hour, minute } = parseSlotKey(key);
        const currentlyActive = isActive(newSlots, day, hour, minute);
        if (dragMode === "add" && !currentlyActive) {
          newSlots.push({ day_of_week: day, hour, minute });
        } else if (dragMode === "remove" && currentlyActive) {
          newSlots = newSlots.filter(
            (s) => !(s.day_of_week === day && s.hour === hour && (s.minute ?? 0) === minute)
          );
        }
      }
    }
    onChange(newSlots);
    setTouchDragging(false);
    setIsDragging(false);
    setDragMode(null);
    setDragStart(null);
    setDragEnd(null);
  }, [isDragging, dragMode, dragStart, dragEnd, getDragSelection, slots, onChange]);

  useEffect(() => {
    if (isDragging) {
      document.body.style.userSelect = "none";
    } else {
      document.body.style.userSelect = "";
    }
    return () => {
      document.body.style.userSelect = "";
    };
  }, [isDragging]);

  const dragSelection = getDragSelection();

  const setWeekdays9to17 = () => {
    const newSlots: Slot[] = [];
    for (let day = 0; day <= 4; day++) {
      for (let hour = 9; hour <= 17; hour++) {
        newSlots.push({ day_of_week: day, hour, minute: 0 });
        newSlots.push({ day_of_week: day, hour, minute: 30 });
      }
    }
    onChange(newSlots);
  };

  const toggleDay = (day: number) => {
    const hasDaySlots = slots.some((s) => s.day_of_week === day);
    if (hasDaySlots) {
      onChange(slots.filter((s) => s.day_of_week !== day));
    } else {
      const newSlots: Slot[] = [];
      for (let hour = 9; hour <= 17; hour++) {
        newSlots.push({ day_of_week: day, hour, minute: 0 });
        newSlots.push({ day_of_week: day, hour, minute: 30 });
      }
      onChange([...slots, ...newSlots]);
    }
  };

  const toggleTimeRange = (hour: number, minute: number) => {
    const key = slotKey(0, hour, minute);
    const hasAny = DAYS.some((_, day) => isActive(slots, day, hour, minute));
    if (hasAny) {
      onChange(slots.filter((s) => !(s.hour === hour && (s.minute ?? 0) === minute)));
    } else {
      const newSlots: Slot[] = [];
      for (let day = 0; day < 7; day++) {
        newSlots.push({ day_of_week: day, hour, minute });
      }
      onChange([...slots, ...newSlots]);
    }
  };

  const toggleCollapsed = (day: number) => {
    setCollapsedDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) {
        next.delete(day);
      } else {
        next.add(day);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className={`${L.hintSize} ${L.font}`} style={{ color: L.muted }}>
          {isDragging ? (dragMode === "add" ? "Selecting…" : "Removing…") : "Drag to select time blocks"}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onChange([])}
            className={`${L.buttonSize} transition-colors ${L.font}`}
            style={L.clear}
          >
            Clear All
          </button>
          <button
            type="button"
            onClick={setWeekdays9to17}
            className={`${L.buttonSize} transition-colors ${L.font}`}
            style={L.preset}
          >
            Weekdays 9–17
          </button>
        </div>
      </div>

      <div className="overflow-y-auto" style={{ maxHeight: "520px" }}>
        <div ref={gridRef} className="select-none">
          {/* Header row */}
          <div
            className="grid gap-px mb-1"
            style={{ gridTemplateColumns: `${L.timeColumn} repeat(7, 1fr)` }}
          >
            <div />
            {DAYS.map((d, dayIdx) => (
              <div
                key={d}
                className="text-center pb-1"
              >
                <button
                  type="button"
                  onClick={() => toggleCollapsed(dayIdx)}
                  className={`${L.daySize} ${L.font} transition-colors hover:text-white`}
                  style={{ color: L.muted }}
                >
                  {d}
                </button>
              </div>
            ))}
          </div>

          {/* Day toggle row */}
          <div
            className="grid gap-px mb-1"
            style={{ gridTemplateColumns: `${L.timeColumn} repeat(7, 1fr)` }}
          >
            <div />
            {DAYS.map((_, dayIdx) => {
              const dayActive = slots.some((s) => s.day_of_week === dayIdx);
              return (
                <button
                  key={dayIdx}
                  type="button"
                  onClick={() => toggleDay(dayIdx)}
                  className={`${L.toggleSize} ${L.round} transition-all ${L.font}`}
                  style={dayActive ? L.dayOn : L.dayOff}
                >
                  {dayActive ? "ON" : "OFF"}
                </button>
              );
            })}
          </div>

          {/* Half-hour rows */}
          <div className="space-y-px">
            {Array.from({ length: 24 }, (_, hour) =>
              [0, 30].map((minute) => {
                const rowKey = slotKey(0, hour, minute);
                const isCollapsed = collapsedDays.size > 0;
                return (
                  <div
                    key={rowKey}
                    data-time-row={rowKey}
                    className="grid gap-px"
                    style={{ gridTemplateColumns: `${L.timeColumn} repeat(7, 1fr)` }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTimeRange(hour, minute)}
                      className={`text-right pr-2 ${L.timeSize} flex items-center justify-end font-[family-name:var(--font-space-mono)] transition-colors ${L.timeHover}`}
                      style={{ color: minute === 0 ? L.timeMajor : L.dim }}
                    >
                      {String(hour).padStart(2, "0")}:{String(minute).padStart(2, "0")}
                    </button>
                    {DAYS.map((_, day) => {
                      const key = slotKey(day, hour, minute);
                      const active = allSlotKeys.has(key);
                      const inDragSelection = dragSelection.has(key);
                      const isDragPreview = inDragSelection && !active;
                      const isDragRemove = inDragSelection && active;
                      const isHovered = hovered === key && !isDragging;
                      const isCollapsed = collapsedDays.has(day);

                      return (
                        <button
                          key={day}
                          type="button"
                          onPointerDown={(e) => handlePointerDown(e, key)}
                          onPointerMove={handlePointerMove}
                          onPointerUp={handlePointerUp}
                          onPointerLeave={() => {
                            if (!isDragging) setHovered(null);
                          }}
                          onPointerEnter={() => {
                            if (!isDragging) setHovered(key);
                          }}
                          onTouchStart={(e) => handleTouchStart(e, key)}
                          onTouchMove={handleTouchMove}
                          onTouchEnd={handleTouchEnd}
                          className={`${L.cellHeight} ${L.round} transition-all duration-75`}
                          style={{
                            ...(isDragRemove ? L.remove : isDragPreview ? L.preview : active ? L.active : isHovered ? L.hover : L.idle),
                            opacity: isCollapsed ? 0.15 : 1,
                            cursor: isDragging ? (dragMode === "add" ? "crosshair" : "not-allowed") : "pointer",
                          }}
                          aria-label={`${DAYS[day]} ${hour}:${String(minute).padStart(2, "0")} ${active ? "remove" : "add"}`}
                        >
                          {active && (
                            <div
                              className="w-1.5 h-1.5 rounded-full mx-auto"
                              style={{ background: isDragRemove ? L.dotRemove : L.dot }}
                            />
                          )}
                          {isDragPreview && !active && (
                            <div
                              className="w-1 h-1 rounded-full mx-auto"
                              style={{ background: L.dotPreview }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 pt-1">
        <div className="flex items-center gap-1.5">
          <div className={`w-3 h-3 ${L.round}`} style={L.active} />
          <span className={`${L.legendSize} ${L.font}`} style={{ color: L.muted }}>
            Available
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className={`w-3 h-3 ${L.round}`} style={L.preview} />
          <span className={`${L.legendSize} ${L.font}`} style={{ color: L.muted }}>
            Drag to add
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className={`w-3 h-3 ${L.round}`} style={L.remove} />
          <span className={`${L.legendSize} ${L.font}`} style={{ color: L.muted }}>
            Drag to remove
          </span>
        </div>
      </div>

      {/* Summary */}
      <div className={`${L.legendSize} ${L.font}`} style={{ color: L.muted }}>
        {slots.length} half-hour slots selected ({(slots.length * 0.5).toFixed(1)} hours)
      </div>
    </div>
  );
}
