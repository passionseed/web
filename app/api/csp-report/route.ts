import { NextRequest } from "next/server";
import { parseViolations } from "@/lib/security/csp-report";

/**
 * Receives Content-Security-Policy-Report-Only violation reports
 * (lib/security/csp.mjs) and writes one short "[csp]" log line per report.
 *
 * Public by design (browsers send these without cookies). Bodies are capped,
 * at most a few reports are logged per request, and URLs are cut to their
 * origin plus a masked path, so join and pay tokens never reach the logs.
 */

const MAX_BYTES = 16 * 1024;

async function readCapped(request: NextRequest): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) return null;
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function POST(request: NextRequest) {
  const text = await readCapped(request);
  if (text === null) return new Response(null, { status: 413 });

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  for (const v of parseViolations(payload)) {
    console.warn(`[csp] ${v.directive} blocked=${v.blocked} page=${v.page}`);
  }
  return new Response(null, { status: 204 });
}
