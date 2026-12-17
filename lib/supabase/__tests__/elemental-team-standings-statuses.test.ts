/**
 * The overview asks mentor_bookings for LIVE_TALK_STATUSES. A value outside
 * the mentor_booking_status enum fails the whole query in Postgres (22P02),
 * and the overview showed "โหลดภาพรวมไม่ได้" for every mentor (2026-12-09).
 * Pins the list to the enum as the migrations define it.
 */
import fs from "fs";
import path from "path";

jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { LIVE_TALK_STATUSES } from "@/lib/supabase/elemental-team-standings";

function enumValues(): Set<string> {
  const dir = path.resolve(__dirname, "../../../supabase/migrations");
  const values = new Set<string>();
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql"))) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    const created = sql.match(/create type\s+(?:public\.)?mentor_booking_status\s+as\s+enum\s*\(([^)]*)\)/i);
    if (created) for (const m of created[1].matchAll(/'([^']+)'/g)) values.add(m[1]);
    for (const m of sql.matchAll(/alter type\s+(?:public\.)?mentor_booking_status\s+add value(?:\s+if not exists)?\s+'([^']+)'/gi)) values.add(m[1]);
  }
  return values;
}

describe("LIVE_TALK_STATUSES", () => {
  it("only names values of mentor_booking_status", () => {
    const values = enumValues();
    expect(values.size).toBeGreaterThan(0);
    for (const status of LIVE_TALK_STATUSES) expect(values).toContain(status);
  });
});
