import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
type Failure = { code: string } | null;

export type FakeRecord = {
  dateOfBirth?: string | null;
  guardian?: Row | null;
  roles?: string[];
  hackathon?: boolean;
  userId?: string | null;
  failRead?: boolean;
  failSave?: boolean;
  /** No profile row to update. */
  noProfile?: boolean;
};

export type Write = { table: string; values: Row };

/** A made-up account behind the few calls the consent check makes. Remembers every write. */
export function fakeSupabase(record: FakeRecord): { client: SupabaseClient; writes: Write[] } {
  const writes: Write[] = [];
  const readError: Failure = record.failRead ? { code: "08006" } : null;
  const saveError: Failure = record.failSave ? { code: "42501" } : null;
  const result = (data: unknown, error: Failure = null) => ({ data: error ? null : data, error });

  function query(answer: () => unknown) {
    const q: Record<string, unknown> = { then: (done: (value: unknown) => unknown) => Promise.resolve(answer()).then(done) };
    for (const step of ["select", "eq", "in", "limit", "maybeSingle", "single"]) q[step] = () => q;
    return q;
  }

  const client = {
    auth: {
      getUser: async () => {
        const id = record.userId === undefined ? "user-1" : record.userId;
        return { data: { user: id ? { id } : null }, error: null };
      },
    },
    rpc: (name: string) =>
      query(() =>
        name === "has_hackathon_registration"
          ? result(Boolean(record.hackathon))
          : result({ date_of_birth: record.dateOfBirth ?? null }, readError)
      ),
    from: (table: string) => ({
      select: () =>
        query(() =>
          table === "user_roles"
            ? result((record.roles ?? []).filter((r) => ["admin", "instructor"].includes(r)).map((role) => ({ role })))
            : result(record.guardian ?? null, readError)
        ),
      update: (values: Row) => {
        writes.push({ table, values });
        return query(() => result(record.noProfile ? [] : [{ id: "user-1" }], saveError));
      },
      upsert: (values: Row) => {
        writes.push({ table, values });
        return query(() => result(null, saveError));
      },
    }),
  };
  return { client: client as unknown as SupabaseClient, writes };
}

/** A birth date `years` and a bit ago, so the age doesn't change with the day the tests run. */
export function bornYearsAgo(years: number): string {
  const day = new Date();
  day.setDate(day.getDate() - 40);
  return `${day.getFullYear() - years}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

export const APPROVED_GUARDIAN = {
  guardian_phone: "0800000000",
  guardian_relationship: "แม่",
  consent_confirmed_at: "2026-01-01T00:00:00Z",
};
