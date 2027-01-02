import { requireFeatureConsent } from "@/lib/consent/requireFeatureConsent";
import { persistMyPathMutation, type MyPathRpcClient } from "@/lib/my-path/server-mutation";
import { createClient } from "@/utils/supabase/server";

export async function POST(request: Request) {
  // Signed out, the save itself answers "authentication_required", which the page knows.
  const consent = await requireFeatureConsent("north_star");
  if (!consent.ok && consent.refusal.code !== "signed_out") return consent.response;

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const supabase = await createClient();
  const result = await persistMyPathMutation(
    supabase as unknown as MyPathRpcClient,
    input
  );
  return Response.json(result.body, { status: result.status });
}
