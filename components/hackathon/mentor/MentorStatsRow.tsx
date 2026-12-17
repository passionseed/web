import { RULE } from "@/components/hackathon/elemental/owner-kit/kit-ui";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { MentorBooking, MentorSessionType, MentorTeamAssignment } from "@/types/mentor";

type Props = {
  bookings: MentorBooking[];
  sessionType: MentorSessionType;
  assignments?: MentorTeamAssignment[];
  maxHoursPerWeek?: number | null;
  /** "elemental" draws the owner pages' ruled numbers, with Thai labels and no weekly cap. */
  look?: "classic" | "elemental";
};

export default function MentorStatsRow({ bookings, sessionType, assignments = [], maxHoursPerWeek, look = "classic" }: Props) {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);

  const thisWeek = bookings.filter((b) => {
    const d = new Date(b.slot_datetime);
    return d >= weekStart && d < weekEnd && b.status !== "cancelled";
  }).length;

  const totalHours =
    bookings
      .filter((b) => b.status !== "cancelled")
      .reduce((sum, b) => sum + b.duration_minutes, 0) / 60;

  const stats =
    sessionType === "group"
      ? [
          { label: "Teams Assigned", value: String(assignments.length) },
          { label: "This Week", value: String(thisWeek) },
          {
            label: "Total Bookings",
            value: String(bookings.filter((b) => b.status !== "cancelled").length),
          },
        ]
      : [
          {
            label: "Total Bookings",
            value: String(bookings.filter((b) => b.status !== "cancelled").length),
          },
          { label: "This Week", value: String(thisWeek) },
          {
            label: "Hours Given",
            value: maxHoursPerWeek
              ? `${totalHours.toFixed(1)}/${maxHoursPerWeek}`
              : totalHours.toFixed(1),
          },
        ];

  if (look === "elemental") {
    const live = bookings.filter((b) => b.status !== "cancelled");
    const waiting = bookings.filter((b) => b.status === "pending" && new Date(b.slot_datetime) >= now).length;
    const figures = [
      { label: "รอคุณตอบรับ", value: String(waiting) },
      { label: "นัดทั้งหมด", value: String(live.length) },
      { label: "ชั่วโมงรวม", value: totalHours.toFixed(1) },
    ];
    return (
      <dl className="grid grid-cols-3" style={{ borderTop: RULE, borderBottom: RULE }}>
        {figures.map((f, i) => (
          <div key={f.label} className="flex flex-col-reverse px-3 py-4 sm:px-5" style={i > 0 ? { borderLeft: RULE } : undefined}>
            <dt className="mt-1 text-[15px] leading-[1.4]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              {f.label}
            </dt>
            <dd className="text-[34px] leading-none" style={{ fontFamily: EL_FONT.mono, color: EL.cream }}>
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-4">
      {stats.map((s) => (
        <div
          key={s.label}
          className="rounded-2xl px-5 py-4 text-center"
          style={{
            background: "linear-gradient(135deg, rgba(13,18,25,0.9), rgba(18,28,41,0.8))",
            border: "1px solid rgba(74,107,130,0.3)",
          }}
        >
          <p
            className="text-2xl font-bold font-[family-name:var(--font-space-mono)]"
            style={{ color: "#91C4E3" }}
          >
            {s.value}
          </p>
          <p
            className="text-xs mt-1 font-[family-name:var(--font-mitr)]"
            style={{ color: "#5a7a94" }}
          >
            {s.label}
          </p>
        </div>
      ))}
    </div>
  );
}
