import { ShiftAdminTabs } from "@/components/admin/ShiftAdminTabs";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { StudentRow, type StudentRowData } from "@/components/admin/shift-high/StudentRow";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { isGuildMember, shiftHighRoles } from "@/lib/discord/shiftHighAdmin";
import { DEFAULT_ADMIN_USERS_QUERY, listAdminUsers, userDisplayName } from "@/lib/supabase/admin-users";
import { countUnpaid, enrollmentsFor } from "@/lib/supabase/shift-high-enrollments";
import { loginAccounts } from "@/lib/supabase/profile-contacts";
import { listTeams, teamForUser } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

/**
 * SHIFT High students for orientation (PS-343): find a student by the email they signed up with
 * (or their name), mark how they are enrolled, link their Discord, give the R1 roles, put them in
 * a team. Admins only. Emails show here and nowhere else.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const db = createServiceRoleClient();

  const [found, teams, roles] = await Promise.all([
    q ? listAdminUsers(db, { ...DEFAULT_ADMIN_USERS_QUERY, q, pageSize: 10 }) : Promise.resolve(null),
    listTeams(db),
    shiftHighRoles().catch(() => ({ cohort: null, teams: [] })),
  ]);
  const users = found?.users ?? [];
  const [logins, statuses, unpaid] = await Promise.all([
    loginAccounts(users.map((u) => u.id)),
    enrollmentsFor(db, users.map((u) => u.id)).catch(() => new Map()),
    countUnpaid(db).catch(() => null),
  ]);
  const rows: StudentRowData[] = await Promise.all(
    users.map(async (u) => {
      const login = logins.get(u.id) ?? { email: null, discordId: null };
      const [inServer, team] = await Promise.all([
        login.discordId ? isGuildMember(login.discordId).catch(() => null) : null,
        teamForUser(db, u.id).catch(() => null),
      ]);
      return {
        id: u.id,
        email: login.email,
        otherEmail: u.email && u.email.toLowerCase() !== login.email?.toLowerCase() ? u.email : null,
        name: userDisplayName(u),
        hasDiscord: Boolean(login.discordId),
        savedDiscord: !login.discordId && Boolean(u.discord_uid),
        inServer,
        team: team ? { id: team.id, name: team.name } : null,
        status: statuses.get(u.id) ?? null,
      };
    }),
  );

  return (
    <div className="space-y-4">
      <ShiftAdminTabs />
      <AdminPageHeader
        eyebrow="SHIFT High"
        title="นักเรียน SHIFT High"
        description="ค้นด้วยอีเมลที่สมัครเว็บ แล้วตั้งสถานะ ลิงก์ Discord ให้ role และใส่ทีม"
      />
      {unpaid !== null && (
        <p className="text-sm">
          ยังไม่จ่าย <b>{unpaid}</b> คน <span className="text-muted-foreground">· ไม่ได้บล็อกอะไร ทีม บอร์ด และ role ใช้ได้ตามปกติ</span>
        </p>
      )}
      <form action="/admin/shift/high/students" className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="อีเมล หรือชื่อ"
          inputMode="email"
          autoFocus
          className="min-w-0 flex-1 rounded-md border px-3 py-2 text-base"
        />
        <button type="submit" className="rounded-md bg-foreground px-4 py-2 text-background">
          ค้นหา
        </button>
      </form>
      {!roles.cohort && <p className="text-sm text-amber-700">ยังไม่พบ role &quot;SHIFT High R1&quot; ในเซิร์ฟเวอร์ Discord (หรือบอทยังไม่ได้ตั้งค่า)</p>}
      {q && rows.length === 0 && <p className="text-sm text-muted-foreground">ไม่พบใครที่ตรงกับ &quot;{q}&quot;</p>}
      <ul className="divide-y rounded-md border">
        {rows.map((row) => (
          <StudentRow key={row.id} row={row} teams={teams.map((t) => ({ id: t.id, name: t.name }))} teamRoles={roles.teams} />
        ))}
      </ul>
    </div>
  );
}
