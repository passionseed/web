import { randomUUID, scryptSync } from "node:crypto";
import { boardId, boardToken, invite } from "./local";

type Row = Record<string, string | number | boolean | null | object>;
const legacySessions = new Map<string, Row>();
const applications = new Map<string, Row>();
const registrations = new Map<string, Row>();
const challenges = new Map<string, Row>();
const members = new Map<string, Row>();
/** What the birth date and parent ask saved, and the projects written after it. By account. */
const birthDates = new Map<string, string>();
const guardians = new Map<string, Row>();
const projects = new Map<string, Row>();

/** A project by its unique name, with what was on record about its owner. */
export function savedProject(name: string) {
  const project = projects.get(name);
  const owner = String(project?.user_id);
  return project && { project, birthDate: birthDates.get(owner) ?? null, guardian: guardians.get(owner) ?? null };
}

export function addBoardMember(userId: string) {
  members.set(userId, { user_id: userId, whiteboard_id: boardId, role: "editor" });
}

// State belongs to a unique email, invite or account, never a global "current user".
export function rest(
  table: string,
  method: string,
  q: URLSearchParams,
  body: Row,
  id?: string,
  onboarded?: boolean
): Row[] | undefined {
  const eq = (key: string) => q.get(key)?.replace(/^eq\./, "");
  switch (table) {
    case "hackathon_participants":
    case "mentor_profiles": {
      const email = eq("email");
      if (!email?.startsWith("role-")) return [];
      const salt = randomUUID();
      return [{ id: email, email, password_hash: salt + ":" + scryptSync(email, salt, 64).toString("hex") }];
    }
    case "hackathon_sessions":
    case "mentor_auth_sessions": {
      if (method === "POST") {
        const email = body.mentor_id ?? body.participant_id;
        const relation = table === "hackathon_sessions" ? "hackathon_participants" : "mentor_profiles";
        legacySessions.set(String(body.token), {
          ...body,
          created_at: new Date().toISOString(),
          [relation]: {
            id: email,
            email,
            name: "Fixture",
            full_name: "Fixture",
            role: "Participant",
            is_approved: false,
          },
        });
      }
      const row = legacySessions.get(eq("token")!);
      return row ? [row] : [];
    }
    case "calendar_blocks":
    case "calendar_notify_settings":
    case "shift_alumni_calendar":
    case "hackathon_feedback":
    case "hackathon_page_views":
    case "hackathon_team_members":
    case "hackathon_participant_inbox_items":
    case "mentor_bookings":
    case "mentor_availability":
    case "pseed_cohorts":
    case "elemental_members":
    case "elemental_session_links":
    case "elemental_boards":
      return [];
    case "projects":
      if (method === "POST") projects.set(String(body.name), body);
      return [{ id: randomUUID(), ...body }];
    case "tags":
      return [];
    case "profiles":
      if (method === "PATCH" && id && typeof body.date_of_birth === "string") birthDates.set(id, body.date_of_birth);
      return eq("id")
        ? [{ id: eq("id")!, tos_accepted_at: "2026-01-01", tos_version: "2025-01-24", date_of_birth: birthDates.get(eq("id")!) ?? null }]
        : [];
    case "rpc/get_my_profile":
      return id
        ? [
            {
              id,
              is_onboarded: onboarded ?? false,
              full_name: "Fixture",
              username: "fixture",
              date_of_birth: onboarded ? "1990-01-01" : birthDates.get(id) ?? null,
            },
          ]
        : [];
    case "shift_high_teams":
      return eq("invite_token") === invite
        ? [{ id: "team", name: "Test Team", station: 1, invite_token: invite, project: null }]
        : [];
    case "whiteboards":
      if (eq("share_token") !== boardToken && eq("id") !== boardId) return [];
      return [
        {
          id: boardId,
          title: "Test Canvas",
          share_token: boardToken,
          owner_id: "owner",
          link_access: "edit",
          elements: [],
        },
      ];
    case "whiteboard_members":
      if (method === "POST") members.set(String(body.user_id), body);
      return [...members.values()].filter(
        (row) => row.whiteboard_id === eq("whiteboard_id") && (!eq("user_id") || row.user_id === eq("user_id"))
      );
    case "shift_applications": {
      const key = eq("join_token") ?? eq("id");
      if (!key || !key.startsWith("join")) return [];
      const row = applications.get(key) ?? {
        id: key,
        status: "accepted",
        paid_at: "2026-01-01",
        cohort: "Fixture",
        nickname: "Fixture",
      };
      if (method === "PATCH") Object.assign(row, body);
      applications.set(key, row);
      return [row];
    }
    case "hackathon_account_code_challenges": {
      const key =
        method === "POST"
          ? String(body.subject_hash) + ":" + body.code_hash
          : eq("subject_hash") + ":" + eq("code_hash");
      if (method === "POST") challenges.set(key, body);
      const row = challenges.get(key);
      if (!row || (method !== "POST" && row.subject_hash !== eq("subject_hash"))) return [];
      if (method === "PATCH") {
        if (row.consumed_at || String(row.expires_at) <= new Date().toISOString()) return [];
        Object.assign(row, body);
      }
      return [{ id: "challenge" }];
    }
    case "hackathon_event_registrations": {
      const pay = eq("pay_token");
      const email = eq("contact_email") ?? (pay?.startsWith("face") ? "paid-" + pay + "@example.invalid" : null);
      if (email?.startsWith("paid-") && !registrations.has(email)) {
        registrations.set(email, {
          id: randomUUID(),
          pay_token: pay ?? randomUUID().replaceAll("-", ""),
          contact_email: email,
          status: "paid",
          user_id: null,
          member_count: 1,
          team_name: "Fixture",
          amount_baht: 0,
          created_at: "2026-01-01",
          hackathon_event_registration_members: [{ nickname: "Fixture", position: 0 }],
        });
      }
      const match = [...registrations.values()].find(
        (r) =>
          r.contact_email === email ||
          r.id === eq("id") ||
          r.pay_token === eq("pay_token") ||
          (r.user_id && q.get("or")?.includes("user_id.eq." + r.user_id))
      );
      if (!match) return [];
      if (method === "PATCH") Object.assign(match, body);
      return [match];
    }
    case "profile_guardian_consents": {
      if (method === "POST" && id) guardians.set(id, body);
      const guardian = id && guardians.get(id);
      return guardian ? [guardian] : [];
    }
    case "onboarding_state":
    case "user_roles":
    case "hackathon_event_handins":
    case "hackathon_event_registration_members":
    case "hackathon_event_teams":
    case "hackathon_link_views":
    case "hackathon_story_proofs":
    case "elemental_demo_day_letter_settings":
    case "shift_students":
    case "shift_camp_cohorts":
    case "shift_high_enrollments":
    case "radar_fields":
    case "rpc/get_my_path_journey":
    case "direction_finder_results":
    case "rpc/get_or_create_user_settings":
    case "funnel_events":
    case "cohort_assignments":
    case "shift_high_team_members":
    case "shift_alumni_members":
    case "shift_island_rsvps":
    case "seedstack_consents":
    case "whiteboard_comments":
    case "expert_interview_rate_limits":
      return [];
  }
}
