"use client";

/**
 * A mentor's home: their calendar by day (teams' requests to answer, accepted
 * talks, and the open time still free), with accept and decline. In the Elemental
 * owner pages' look (OwnerFrame). Elemental has one kind of mentor, so there
 * is no type badge; an account left as a "group" mentor from the first
 * edition still gets its team-submissions tab.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { OwnerFrame, Tag } from "@/components/hackathon/elemental/owner-kit/OwnerFrame";
import MentorBookingCard from "@/components/hackathon/mentor/MentorBookingCard";
import { MentorCalendarSync, type ConnectResult } from "@/components/hackathon/mentor/MentorCalendarSync";
import { MentorSchedule } from "@/components/hackathon/mentor/MentorSchedule";
import MentorStatsRow from "@/components/hackathon/mentor/MentorStatsRow";
import { MentorTeamSubmissions } from "@/components/hackathon/mentor/MentorTeamSubmissions";
import { DiscordJoin, Section } from "@/components/hackathon/mentor/mentor-ui";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import type { CalendarState } from "@/lib/hackathon/elemental/mentor-calendar-sync";
import { buildMentorSchedule, type OpenSlot } from "@/lib/hackathon/elemental/mentor-schedule";
import type { MentorProfile, MentorBooking, MentorTeamAssignment } from "@/types/mentor";

type BookingFilter = "schedule" | "past";
type DashTab = "bookings" | "teams";

const FILTERS: Array<{ key: BookingFilter; label: string; empty: string }> = [
  { key: "schedule", label: "ตารางนัด", empty: "" },
  { key: "past", label: "ผ่านมาแล้วและยกเลิก", empty: "ยังไม่มีนัดที่ผ่านมาหรือยกเลิก" },
];

const DASH_TABS: Array<{ key: DashTab; label: string }> = [
  { key: "bookings", label: "การจอง" },
  { key: "teams", label: "งานของทีม" },
];

/** A pair or trio of square tabs, the chosen one filled cream, as the owner page's login tabs. */
function Tabs<K extends string>({ tabs, value, onChange, label }: { tabs: Array<{ key: K; label: string }>; value: K; onChange: (k: K) => void; label: string }) {
  return (
    <div className="grid max-w-[560px]" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }} role="tablist" aria-label={label}>
      {tabs.map((t) => {
        const on = value === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className="min-h-[48px] px-3 text-[17px]"
            style={{ border: `1px solid ${EL.cream}`, background: on ? EL.cream : "transparent", color: on ? EL.ink : EL.cream, fontWeight: on ? 400 : 300 }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export default function MentorDashboardPage() {
  const router = useRouter();
  const [mentor, setMentor] = useState<MentorProfile | null>(null);
  const [bookings, setBookings] = useState<MentorBooking[]>([]);
  const [assignments, setAssignments] = useState<MentorTeamAssignment[]>([]);
  const [filter, setFilter] = useState<BookingFilter>("schedule");
  const [openSlots, setOpenSlots] = useState<OpenSlot[]>([]);
  const [dashTab, setDashTab] = useState<DashTab>("bookings");
  const [toggling, setToggling] = useState(false);
  const [calendar, setCalendar] = useState<CalendarState | null>(null);
  const [connectResult, setConnectResult] = useState<ConnectResult | null>(null);

  const loadCalendar = useCallback(() => {
    fetch("/api/hackathon/mentor/google")
      .then((r) => r.json())
      .then((data) => data.state && setCalendar(data.state))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch("/api/hackathon/mentor/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.mentor) {
          router.replace("/hackathon/mentor/login");
          return;
        }
        setMentor(data.mentor);
      })
      .catch(() => router.replace("/hackathon/mentor/login"));

    fetch("/api/hackathon/mentor/bookings?filter=all")
      .then((r) => r.json())
      .then((data) => setBookings(data.bookings ?? []));

    // Their weekly open hours, to show the time no team has booked yet.
    fetch("/api/hackathon/mentor/availability")
      .then((r) => r.json())
      .then((data) => setOpenSlots((data.slots ?? []).map((s: OpenSlot) => ({ day_of_week: s.day_of_week, hour: s.hour, minute: s.minute ?? 0 }))))
      .catch(() => undefined);

    loadCalendar();
    // Back from Google's permission page: say how it went, then clean the address.
    const came = new URLSearchParams(window.location.search).get("calendar");
    if (came === "connected" || came === "denied" || came === "failed") {
      setConnectResult(came);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [router, loadCalendar]);

  useEffect(() => {
    if (!mentor?.id) return;

    fetch("/api/hackathon/mentor/teams")
      .then((r) => r.json())
      .then((data) => {
        const teams = data.teams ?? [];
        const assigned = teams
          .filter((t: { is_assigned: boolean }) => t.is_assigned)
          .map((t: { id: string }, i: number) => ({
            id: `assignment-${i}`,
            mentor_id: mentor.id,
            team_id: t.id,
            hackathon_id: "",
            assigned_at: "",
            assigned_by: null,
          }));
        setAssignments(assigned);
      });
  }, [mentor?.id]);

  const handleToggleAvailability = async () => {
    if (!mentor || toggling) return;
    setToggling(true);
    const next = !mentor.is_accepting_bookings;
    try {
      const res = await fetch("/api/hackathon/mentor/availability-toggle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_accepting_bookings: next }),
      });
      if (res.ok) {
        setMentor((m) => m ? { ...m, is_accepting_bookings: next } : m);
      }
    } finally {
      setToggling(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/hackathon/mentor/logout", { method: "POST" });
    router.push("/hackathon/mentor/login");
  };

  const schedule = useMemo(() => buildMentorSchedule(bookings, openSlots), [bookings, openSlots]);
  const updateBooking = (updated: MentorBooking) => {
    setBookings((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    // Accepting or cancelling changes what belongs in Google Calendar.
    loadCalendar();
  };
  const savedInCalendar = useMemo(() => (calendar?.configured && calendar.connected ? new Set(calendar.saved) : null), [calendar]);

  if (!mentor) {
    return (
      <OwnerFrame tag="Mentor">
        <p className="mt-12 text-[18px]" style={{ fontWeight: 300, color: EL.creamSoft }} role="status">
          กำลังโหลด
        </p>
      </OwnerFrame>
    );
  }

  const isGroup = mentor.session_type === "group";
  const showBookings = !isGroup || dashTab === "bookings";

  return (
    <OwnerFrame tag="Mentor">
      <h1 className="mt-12 break-words text-[40px] leading-[1.15] sm:text-[60px]" style={{ fontWeight: 200 }}>
        {mentor.full_name}
      </h1>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {mentor.is_approved ? <Tag color={EL.toxicCyan}>อนุมัติแล้ว</Tag> : <Tag color={EL.flameCore}>รอทีมงานอนุมัติ</Tag>}
        {mentor.line_user_id ? <Tag color={EL.toxicCyan}>เชื่อมต่อ LINE แล้ว</Tag> : <Tag>ยังไม่เชื่อมต่อ LINE</Tag>}
      </p>
      <DiscordJoin />
      {!mentor.is_approved && (
        <p className="mt-3 max-w-[560px] text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
          ทีมนักเรียนจะเห็นโปรไฟล์และจองเวลาของคุณได้เมื่อทีมงานอนุมัติแล้ว ระหว่างนี้ใส่รูปและเวลาที่สะดวกไว้ก่อนได้
        </p>
      )}
      <Link href="/hackathon/mentor/profile" className="mt-6 inline-flex min-h-[48px] items-center px-5 text-[17px]" style={{ border: `1px solid ${EL.cream}`, fontWeight: 400 }}>
        แก้โปรไฟล์และเวลาที่สะดวก
      </Link>
      {/* Every team's rank, board and notes. Needs the Mentor role on the Elemental Discord, not this login. */}
      <Link href="/hackathon/elemental/teams" className="ml-3 mt-6 inline-flex min-h-[48px] items-center px-5 text-[17px]" style={{ border: `1px solid ${EL.cream}`, fontWeight: 400 }}>
        ภาพรวมทุกทีม
      </Link>

      <div className="mt-10">
        <MentorStatsRow bookings={bookings} sessionType={mentor.session_type} assignments={assignments} look="elemental" />
      </div>

      {isGroup && (
        <div className="mt-8">
          <Tabs tabs={DASH_TABS} value={dashTab} onChange={setDashTab} label="การจองหรืองานของทีม" />
        </div>
      )}

      {isGroup && dashTab === "teams" && (
        <Section title="งานของทีม">
          {/* First-edition panel, still in its own colours on a dark slab. */}
          <div className="p-4 sm:p-6" style={{ background: "rgba(8,10,14,0.92)" }}>
            <MentorTeamSubmissions />
          </div>
        </Section>
      )}

      {showBookings && (
        <Section title="ตารางของคุณ">
          <Tabs tabs={FILTERS} value={filter} onChange={setFilter} label="ช่วงเวลาของนัด" />
          {filter === "schedule" ? (
            <>
              <MentorCalendarSync key={connectResult ?? "none"} state={calendar} result={connectResult} onState={setCalendar} />
              {schedule.waiting > 0 && (
                <p className="mt-6 px-4 py-3 text-[17px] leading-[1.5]" style={{ border: `1px solid ${EL.flameCore}`, fontWeight: 400 }} role="status">
                  มี {schedule.waiting} นัดรอคุณตอบรับ ดูในวันด้านล่าง
                </p>
              )}
              {schedule.days.length === 0 ? (
                <p className="mt-6 text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                  ช่วงคุยกับ Mentor จบแล้ว ไม่มีนัดที่กำลังจะถึง
                </p>
              ) : (
                <MentorSchedule schedule={schedule} hasOpenHours={openSlots.length > 0} onUpdate={updateBooking} savedInCalendar={savedInCalendar} />
              )}
            </>
          ) : schedule.past.length === 0 ? (
            <p className="mt-6 text-[18px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              {FILTERS.find((f) => f.key === filter)?.empty}
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              {schedule.past.map((b) => (
                <MentorBookingCard key={b.id} booking={b} look="elemental" onUpdate={updateBooking} />
              ))}
            </div>
          )}
        </Section>
      )}

      <button type="button" onClick={handleLogout} className="mt-12 min-h-[44px] text-[16px] underline underline-offset-4" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ออกจากระบบ (Log out)
      </button>
    </OwnerFrame>
  );
}
