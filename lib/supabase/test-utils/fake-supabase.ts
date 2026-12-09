/**
 * A small in-memory stand-in for the service-role Supabase client, for tests that
 * need several tables: select / insert / upsert / update / delete with eq, is, in,
 * or ("a.eq.x,b.eq.y"), order, limit, maybeSingle; and a storage bucket that keeps
 * uploads. Columns in select() are ignored: whole rows come back.
 */
export type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

let seq = 0;
const newId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

export function fakeSupabase(tables: Tables) {
  const uploads = new Map<string, { bytes: Buffer; contentType?: string }>();
  const from = (name: string) => {
    tables[name] ??= [];
    const rows = tables[name];
    const filters: ((r: Row) => boolean)[] = [];
    let op: { kind: "select" } | { kind: "insert"; values: Row[] } | { kind: "upsert"; values: Row[]; on: string[] } | { kind: "update"; patch: Row } | { kind: "delete" } = { kind: "select" };
    let limit = Infinity;
    const matches = () => rows.filter((r) => filters.every((f) => f(r))).slice(0, limit);
    const run = (single: boolean) => {
      if (op.kind === "insert") {
        const made = op.values.map((v) => ({ id: newId(), ...v }));
        rows.push(...made);
        return { data: single ? made[0] : made, error: null };
      }
      if (op.kind === "upsert") {
        const on = op.on;
        const out = op.values.map((v) => {
          const hit = rows.find((r) => on.every((c) => r[c] === v[c]));
          if (hit) return Object.assign(hit, v);
          const made = { id: newId(), ...v };
          rows.push(made);
          return made;
        });
        return { data: single ? out[0] : out, error: null };
      }
      if (op.kind === "update") {
        const hit = matches();
        for (const r of hit) Object.assign(r, op.patch);
        return { data: single ? (hit[0] ?? null) : hit, error: null };
      }
      if (op.kind === "delete") {
        const hit = matches();
        for (const r of hit) rows.splice(rows.indexOf(r), 1);
        return { data: hit, error: null };
      }
      const hit = matches();
      return { data: single ? (hit[0] ?? null) : hit, error: null };
    };
    const q = {
      select: () => q,
      insert: (v: Row | Row[]) => ((op = { kind: "insert", values: Array.isArray(v) ? v : [v] }), q),
      upsert: (v: Row | Row[], o?: { onConflict?: string }) => (
        (op = { kind: "upsert", values: Array.isArray(v) ? v : [v], on: (o?.onConflict ?? "id").split(",").map((s) => s.trim()) }), q
      ),
      update: (patch: Row) => ((op = { kind: "update", patch }), q),
      delete: () => ((op = { kind: "delete" }), q),
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      neq: (c: string, v: unknown) => (filters.push((r) => r[c] !== v), q),
      is: (c: string, v: unknown) => (filters.push((r) => (r[c] ?? null) === v), q),
      in: (c: string, vs: unknown[]) => (filters.push((r) => vs.includes(r[c])), q),
      or: (expr: string) => {
        const parts = expr.split(",").map((p) => p.split(".eq."));
        filters.push((r) => parts.some(([c, v]) => String(r[c]) === v));
        return q;
      },
      order: () => q,
      limit: (n: number) => ((limit = n), q),
      maybeSingle: () => Promise.resolve(run(true)),
      single: () => Promise.resolve(run(true)),
      then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => Promise.resolve(run(false)).then(ok, fail),
    };
    return q;
  };
  const storage = {
    from: (bucket: string) => ({
      upload: async (path: string, bytes: Buffer, o?: { contentType?: string }) => {
        uploads.set(`${bucket}/${path}`, { bytes, contentType: o?.contentType });
        return { data: { path }, error: null };
      },
      download: async (path: string) => {
        const f = uploads.get(`${bucket}/${path}`);
        return f ? { data: new Blob([new Uint8Array(f.bytes)]), error: null } : { data: null, error: { message: "not found", statusCode: "404" } };
      },
      createSignedUrl: async (path: string, seconds: number) => ({ data: { signedUrl: `https://signed/${bucket}/${path}?ttl=${seconds}` }, error: null }),
      remove: async (paths: string[]) => {
        for (const p of paths) uploads.delete(`${bucket}/${p}`);
        return { data: [], error: null };
      },
    }),
  };
  return { client: { from, storage }, uploads, tables };
}
