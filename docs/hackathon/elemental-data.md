# Elemental: the data we collect, and what a study needs

Elemental (December 2026: online 5 to 10 December, Demo Day 12 December; event slug and edition key `elemental-2026`)
collects data in about twenty places. This page lists each source, the keys
that say **who**, **which team** and **when**, and the gaps that would block a
later internal study of how working habits relate to final scores (HAC-117).
The study is internal and never published. Students are mostly minors: use
only members who count under `researchCounts()` in
`lib/hackathon/elemental/research.ts`. Consent lives on
`hackathon_event_registration_members` (`student_research_opt_in`,
`parent_research_opt_in`, `parent_consented_at`, `parent_declined_at`,
`parent_withdrawn_at`; migrations `20261201205000_elemental_research_consent.sql`
and `20261201230500_elemental_consent_recheck.sql`). Pseudonymise before
analysis.

Audit method: a static read of `supabase/migrations`, `lib/`, `app/` and
`bot/src/elemental` on 7 December 2026. Nothing here was read from production.

## The identity spine

Two worlds, the web sign-up and the Discord island, joined through the
registration and the Discord id.

| From → to | How |
|---|---|
| sign-up → people | `hackathon_event_registration_members.registration_id` (PII lives here) |
| sign-up → web team | `hackathon_event_registrations.team_id` → `hackathon_event_teams.id` |
| sign-up → account, Discord | `hackathon_event_registrations.user_id`, `discord_user_id` (one per sign-up) |
| sign-up → island member | `elemental_members.registration_member_id` (the bridge takes member position 1) |
| island member → island team | `elemental_members.team_id` → `elemental_teams.id` |
| island team → web team | `elemental_teams.hackathon_team_id` (NULL for teams made in Discord) |
| account → island member | no column: `auth.identities` (provider `discord`).`provider_id` = `elemental_members.discord_user_id` |

Use `elemental_members.id` (or `registration_member_id`) as the study's person
key. Staff notes, onsite estimates and web hand-ins use the **web** team id;
bot tables use the **island** team id.

## Sources

| Source | One row is | Who | Team | When | Gap |
|---|---|---|---|---|---|
| `elemental_voice_sessions` + `_spans` (sibling PR #653, not on `main` yet) | a stay in a voice room; mute/camera/screen spans | `discord_user_id`, `member_id`, `registration_id` | `member_team_id`, `room_team_id` | `joined_at`, `left_at` | Off until `ELEMENTAL_VOICE_LOG=1`; starts mid-event, so earlier days have none |
| `whiteboard_changes` | one save of a board | `user_id` (first editor in the save) | via `elemental_boards.board_id` | `created_at` | A save with two people's edits credits one; `items` has no author |
| `whiteboard_versions` | 30-minute snapshot | none | via board | `created_at` | Newest 100 only; no author |
| `elemental_teams.evidence_boxes` | current filled evidence boxes | none | the team | `evidence_at` | Overwritten; history now in `elemental_evidence_log` (this PR) |
| `elemental_evidence_log` (this PR) | one change of a team's evidence boxes | none | `team_id` | `at` | Starts when the migration is applied |
| `elemental_lesson_progress` | one lesson part per member | `member_id` | `team_id` | `created_at`, `finished_at` | Last answer only |
| `elemental_checkins` | one check-in per team per day | `discord_user_id` (first only) | `team_id` | `day` | Later teammates that day are dropped; treat as team-level |
| `elemental_tester_entries`, `elemental_interview_entries` | a person tested, an interview logged | `logger_discord_id` | `team_id` | `created_at` | Tester text is purged at retention; interview entries are not (see gap 6) |
| `elemental_badges` | a badge on a team plot | `awarded_by` | `team_id` | `created_at` | Team-level only |
| `elemental_audit` | a bot action (claim, team, lesson, mentor booking, hand-in) | `actor` (text) | inside `target`/`detail` | `at` | Actor and team are not columns |
| `hackathon_event_handins`, `elemental_teams.handin_url` | the team's hand-in (two paths) | last saver | web team / island team | `submitted_at` | Last editor only; reconcile the two |
| `elemental_team_notes` | a staff note | staff | web team | `created_at` | Subjective: do not use as a predictor |
| `elemental_team_onsite_scores` | a staff 0 to 100 onsite estimate | staff | web team | `updated_at` | Latest value only; an estimate, not a score |
| `mentor_bookings` (`elemental_team_id`) | a mentor talk | booker only in `elemental_audit` (`mentor_book`) | `elemental_team_id` | `slot_datetime` | Attendance is `status` only |
| Owner Q&A (`owner-qa-store.ts`) | a Q&A session | none | none | `startsAt` | Bucket JSON, no attendance: not joinable |
| `hackathon_events` | a UI event (funnel, clicks) | `user_id` (this PR, signed-in only); `participant_id` is the old SHIFT login | none | `created_at` | Before this PR, anonymous for every Elemental student |
| `hackathon_page_views`, `hackathon_link_views` | a page view; one device per share link | none | none | `viewed_at` / `created_at` | Anonymous by design |
| `hackathon_orientation_answers` | pre-event questionnaire per sign-up | `registration_id`, `user_id` | via sign-up | `updated_at` | Overwritten |
| `hackathon_research_responses` | start/end questionnaire per member | `member_id`, `registration_id` | via sign-up | `created_at` | Answers only; consent is on `hackathon_event_registration_members` |
| `elemental_team_invites`, `elemental_claims` | team invites; claim codes | `discord_user_id`, `used_by` | `team_id` | `created_at`, `used_at` | |
| `elemental_reports`, `elemental_kit_*` | safety reports; kit shipping | | | | Exclude from any study |

## Gaps

Fixed in HAC-117:
- `hackathon_events` now stores the signed-in account (`user_id`, set from the session in `app/api/hackathon/track-event/route.ts`). Migration `20261207130000_hackathon_events_user_id.sql`.
- Evidence history: `elemental_evidence_log`, appended by a trigger on `elemental_teams.evidence_boxes`. Migration `20261207150100_elemental_evidence_log.sql`.
- Voice-room time: sibling PR #653 (`docs/hackathon/elemental-voice-log.md` there).

Large, not fixed (each needs a decision or a schema):
1. **No final scores in the database.** Judge slots are bucket JSON with no scores. Without a table (team, judge, criterion, score), there is nothing to join against.
2. **Whiteboard authorship per edit.** `whiteboard_merge_elements` could add `'by', el->'customData'->>'updatedBy'` to each `items` entry (one line, future rows only). Left to the whiteboard owner (HAC-119).
3. **Overwritten values:** onsite estimates, hand-ins, lesson answers and check-ins keep only the latest or first row. Each needs an append-only log like `elemental_evidence_log`.
4. **Team key split:** island teams made in Discord have no `hackathon_team_id`; map them through members' sign-ups.
5. **Group sign-ups:** only member position 1 of a multi-person sign-up is bridged to Discord.
6. **Retention:** `elemental_purge_edition` clears Discord ids and member links after `retention_until`. It does not touch `elemental_interview_entries` (logger id and free text), `hackathon_events.user_id` or `whiteboard_changes.user_id`. The voice log (#653) is deleted by its own trigger on `purged_at`. Export and pseudonymise before the purge date.
7. **Pre-sign-up funnel:** the browser `sid` in `event_data` is never tied to the sign-up, so it can't be linked to a person later.
8. **Q&A and mentor attendance** are not recorded.

## Notice to students (DRAFT, not sent)

Post once in #news before `ELEMENTAL_VOICE_LOG=1` is turned on, and send the
same to parents by email or LINE (parents are not on Discord). Big's go
required. Thai copy still needs the multi-model review in `AGENTS.md`. Two
blanks only Big can fill: the deletion date (`elemental_settings.retention_until`)
and where to ask privately. The consent notice students and parents already
accepted (`lib/hackathon/elemental/research-notice.ts`) does not mention
voice-room logging; whether to update it (and bump its version) is Big's call.

> **แจ้งเรื่องข้อมูล**
> ระหว่างงาน Elemental บอทของ PassionSeed เก็บแค่เวลาเข้าออกห้องเสียงของทีมใน Discord และสถานะว่าเปิดไมค์ เปิดกล้อง หรือแชร์จออยู่ไหม
> บอทไม่ได้อัดเสียง ไม่ได้บันทึกภาพกล้องหรือหน้าจอ และไม่ได้เก็บสิ่งที่คุยกัน
> ข้อมูลห้องเสียงนี้ทีมงานใช้ภายในเท่านั้น เพื่อดูว่าการนั่งทำงานด้วยกันช่วยให้ผลงานดีขึ้นแค่ไหน ไม่เผยแพร่ ไม่ได้ใช้ให้คะแนน และจะลบส่วนที่บอกว่าเป็นใครภายใน [วันที่]
> งานวิจัยใช้เฉพาะข้อมูลของคนที่ยินยอมไว้แล้ว ส่วน whiteboard และบทเรียน ทีมงานยังดูเพื่อช่วยทีมและส่งกรรมการเหมือนเดิม
> สงสัยถามได้ที่ #ถามทีมงาน ถ้าไม่อยากให้ใช้ข้อมูลของตัวเอง ทักทีมงานส่วนตัวได้ที่ [ช่องทาง]

> **About your data**
> During Elemental, the PassionSeed bot records only when you join and leave your team's Discord voice room, and whether your mic, camera or screen share is on.
> It does not record audio, camera or screen video, or anything you say.
> The team uses this voice-room data internally to learn whether working together helps projects. It is never published, not used for scoring, and the parts that identify you are deleted by [date].
> Research only uses data from people who agreed to it. Whiteboards and lessons are still seen by staff and judges as usual.
> Questions? Ask in #ถามทีมงาน. To keep your data out, message staff privately at [channel].
