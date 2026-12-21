import { ShiftAdminTabs } from "@/components/admin/ShiftAdminTabs";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { StudentRow, type StudentRowData } from "@/components/admin/shift-high/StudentRow";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { isGuildMember, shiftHighRoles } from "@/lib/discord/shiftHighAdmin";
import { DEFAULT_ADMIN_USERS_QUERY, listAdminUsers, userDisplayName } from "@/lib/supabase/admin-users";
import { countUnpaid, enrollmentsFor } from "@/lib/supabase/shift-high-enrollments";
import { listTeams, teamForUser } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

/** The Discord account on a login: the Discord sign-in, else the id saved on the profile. */
async function discordOf(db: ReturnType<typeof createServiceRoleClient>, userId: string, saved: string | null) {
  const { data } = await db.auth.admin.getUserById(userId);
  const identity = data?.user?.identities?.find((i) => i.provider === "discord");
  const fromLogin = (identity?.identity_data?.provider_id as string | undefined) ?? identity?.id ?? null;
  return { id: fromLogin ?? (saved && /^\d{15,22}$/.test(saved) ? saved : null), fromLogin: Boolean(fromLogin) };
}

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
  const [statuses, unpaid] = await Promise.all([
    enrollmentsFor(db, users.map((u) => u.id)).catch(() => new Map()),
    countUnpaid(db).catch(() => null),
  ]);
  const rows: StudentRowData[] = await Promise.all(
    users.map(async (u) => {
      const [discord, team] = await Promise.all([
        discordOf(db, u.id, u.discord_uid).catch(() => ({ id: null, fromLogin: false })),
        teamForUser(db, u.id).catch(() => null),
      ]);
      const inServer = discord.id ? await isGuildMember(discord.id).catch(() => null) : null;
      return {
        id: u.id,
        email: u.email,
        name: userDisplayName(u),
        discordId: discord.id,
        discordFromLogin: discord.fromLogin,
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
