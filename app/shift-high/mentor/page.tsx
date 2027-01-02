import { maskEmail } from "@/lib/supabase/admin-search";
import { loginAccounts } from "@/lib/supabase/profile-contacts";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { MentorStation } from "@/components/shift/high/map/MentorStation";
import { SkillTree } from "@/components/shift/high/map/SkillTree";
import s from "@/components/shift/high/map/map.module.css";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { DEFAULT_ADMIN_USERS_QUERY, getAdminUser, listAdminUsers } from "@/lib/supabase/admin-users";
import { getStation, listGrants } from "@/lib/supabase/shift-high-skills";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "เมนเทอร์ | SHIFT High",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; student?: string }> }) {
  const viewer = await getShiftHighViewer();
  if (!viewer) redirect("/login?next=/shift-high/mentor");
  if (!viewer.isMentor) redirect("/shift-high/skills");

  const { q = "", student } = await searchParams;
  const db = createServiceRoleClient();
  const people = q.trim()
    ? (await listAdminUsers(db, { ...DEFAULT_ADMIN_USERS_QUERY, q: q.trim().slice(0, 80), pageSize: 10 })).users
    : [];
  const picked = student && UUID.test(student) ? await getAdminUser(db, student) : null;
  // Two people can have the same name: show which login each one is, without the whole address.
  const logins = await loginAccounts([...people.map((p) => p.id), picked?.id]);
  const loginHint = (id: string) => maskEmail(logins.get(id)?.email) ?? "ไม่มีอีเมลล็อกอิน";
  const [grants, station] = picked ? await Promise.all([listGrants(db, picked.id), getStation(db, picked.id)]) : [[], null];

  return (
    <ShiftHighShell
      tab="mentor"
      title="ให้เลเวล"
      lead="ถามแทนบอก ให้เลเวลเมื่อเห็นหลักฐานจริงเท่านั้น และไม่ใส่ข้อมูลส่วนตัวในหลักฐาน"
      showMentor
    >
      <form className={s.search} action="/shift-high/mentor">
        <input className={s.input} name="q" defaultValue={q} placeholder="ค้นหานักเรียน: ชื่อ ชื่อผู้ใช้ หรืออีเมล" />
        <button className={s.btn} type="submit">
          ค้นหา
        </button>
      </form>

      {people.length > 0 && (
        <ul className={s.people}>
          {people.map((p) => (
            <li key={p.id}>
              <Link href={`/shift-high/mentor?student=${p.id}`}>{p.full_name || p.username || "ไม่มีชื่อ"} · {loginHint(p.id)}</Link>
            </li>
          ))}
        </ul>
      )}

      {picked && (
        <>
          <h2 className={s.h2} style={{ marginTop: 24 }}>
            {picked.full_name || picked.username || "นักเรียน"} · {loginHint(picked.id)}
          </h2>
          <MentorStation studentId={picked.id} station={station} />
          <SkillTree grants={grants} studentId={picked.id} />
        </>
      )}
    </ShiftHighShell>
  );
}
