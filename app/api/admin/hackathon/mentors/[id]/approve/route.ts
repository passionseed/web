import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { ensureElementalMentor } from "@/lib/supabase/elemental-mentor-door";

function getHackathonServiceClient() {
  return createServiceClient(
    process.env.HACKATHON_SUPABASE_URL!,
    process.env.HACKATHON_SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin");
  if (!roles || roles.length === 0) return null;
  return user;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { id } = await params;
  const { error } = await getHackathonServiceClient()
    .from("mentor_profiles")
    .update({ is_approved: true })
    .eq("id", id);

  if (error) return NextResponse.json({ error: "Failed to approve mentor" }, { status: 500 });
  // Approved mentors show to Elemental teams on their open hours for 6 to 9 Dec.
  await ensureElementalMentor(id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { id } = await params;
  const { error } = await getHackathonServiceClient()
    .from("mentor_profiles")
    .update({ is_approved: false })
    .eq("id", id);

  if (error) return NextResponse.json({ error: "Failed to revoke mentor" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
