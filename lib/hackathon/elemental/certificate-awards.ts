import type { CertificateKind } from "./certificate";

/**
 * Who gets which Elemental 2026 certificate (Angpao, 2026-12-14).
 *
 * The 8 prizes are the results announced at Demo Day on 12 December: the top
 * 3 and one winner for each element. Keys are web team ids
 * (hackathon_event_teams.id); the team's name is beside each for review.
 * Every other team with a live Demo Day invite gets the finalist certificate
 * (lib/supabase/elemental-feedback.ts looks that up), and the rest get the
 * one for taking part. A team holds one certificate: its highest award.
 */
export const CERT_PRIZES: Readonly<Record<string, Exclude<CertificateKind, "participation" | "finalist">>> = {
  "ae73a0fd-759b-46a5-a89f-4cb48f0e5bfb": "first", // Primadon (Air)
  "54d245c6-2737-4a07-9411-c876544f5094": "second", // NambahWon (Aether)
  "ca835967-14cf-4af0-9536-65ae22e6fa45": "third", // วัตถุดิปทำลาบ (Aether)
  "e7efb33e-72a5-43a0-9aa3-f144bd58e8be": "element", // เอาจริงจนปวดตด (Earth)
  "23350a78-71ce-43a3-b769-c0e615f25c26": "element", // เมนิเฟส, project RAI-SHARE (Fire)
  "68d3a5f3-0d73-48d5-91e9-0ec0ee4f287a": "element", // มานอนอ้วน (Water)
  "3b972895-a4a7-44fb-b7f2-8f4c45ccdf57": "element", // Compul (Air)
  "3801b3d5-ff38-4352-a37c-5c52f8c39a1e": "element", // ลือวิแสด (Aether)
};

/** The team's prize, or null. A student with no team has none. */
export function certificatePrize(teamId: string | null): CertificateKind | null {
  return (teamId && CERT_PRIZES[teamId]) || null;
}

/** A prize first, then finalist for a team invited to Demo Day, then taking part. */
export function certificateKindFor(teamId: string | null, invitedToDemoDay: boolean): CertificateKind {
  return certificatePrize(teamId) ?? (invitedToDemoDay ? "finalist" : "participation");
}
