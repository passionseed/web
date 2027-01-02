/** Someone's own words, as they could be slipped into a request meant for clicks. */
export const TYPED = "หนูชื่อ มะลิ อยู่โรงเรียน เบอร์ 08";

type ClickRoute = {
  method?: "POST" | "PUT";
  params?: Record<string, string>;
  /** A real click: it saves something, and never asks. */
  click: Record<string, unknown>;
  /** The same request with typed words in every place that could carry them. */
  smuggled: Array<Record<string, unknown>>;
};

const ID = "11111111-1111-4111-8111-111111111111";
const reflection = { enrollmentId: ID, dayNumber: 1, energyLevel: 5, confusionLevel: 5, interestLevel: 5, decision: "continue_now" };
const quit = { ...reflection, decision: "quit", exitReflection: { reasonCategory: "boring", interestChange: "less" } };
const end = { ...reflection, decision: "final_reflection", endReflection: { overallInterest: 5, fitLevel: 5, wouldExploreDeeper: "yes" } };

/**
 * Every API route that saves a click without asking, or asks only when there is
 * text. clicks.test.ts sends each one typed words and checks that none are
 * saved; coverage.test.ts fails when such a route is missing here.
 */
export const CLICK_ROUTES: Record<string, ClickRoute> = {
  "assignments/[id]/progress": {
    method: "PUT",
    params: { id: ID },
    click: { enrollment_id: ID, status: "in_progress" },
    smuggled: [{ enrollment_id: ID, status: TYPED }, { enrollment_id: ID, status: "done", completed_at: TYPED }],
  },
  "careers/track": {
    click: { view_type: "list", event_type: "view_loaded", session_id: "abc123", payload: { seconds: 10 } },
    smuggled: [
      { view_type: "list", event_type: "view_loaded", session_id: "abc123", payload: { note: TYPED, deep: { [TYPED]: true }, list: [TYPED] } },
      { view_type: "list", event_type: TYPED, session_id: "abc123" },
    ],
  },
  "maps/[mapId]/enroll": { params: { mapId: ID }, click: {}, smuggled: [{ note: TYPED }] },
  "maps/[mapId]/progress": {
    params: { mapId: ID },
    click: { node_id: ID, status: "in_progress" },
    smuggled: [{ node_id: ID, status: TYPED }, { node_id: ID, status: "done", submitted_at: TYPED }, { node_id: ID, status: "done", note: TYPED }],
  },
  "my-path/events": {
    click: { sessionId: "session_123", eventType: "career_preview_opened", metadata: {} },
    smuggled: [{ sessionId: "session_123", eventType: "career_preview_opened", metadata: { note: TYPED } }],
  },
  "my-path/radar": {
    click: { clientEventId: "event_1", careerSlug: "ux-designer", intent: "saved", occurredAt: "2027-01-02T00:00:00Z" },
    smuggled: [{ clientEventId: "event_1", careerSlug: "ux-designer", intent: "saved", occurredAt: "2027-01-02T00:00:00Z", note: TYPED }],
  },
  "onboarding/state": {
    click: { step: "interest", collected_data: { language: "th", mode: "explore" } },
    smuggled: [{ step: "interest", collected_data: { language: "th", name: TYPED, interests: [TYPED], [TYPED]: true } }],
  },
  "pathlab/assessments/submit": {
    click: { progress_id: ID, assessment_id: "quiz", quiz_answers: { q1: "A" } },
    smuggled: [
      { progress_id: ID, assessment_id: "quiz", quiz_answers: { q1: TYPED, [TYPED]: "A" } },
      { progress_id: ID, assessment_id: "quiz", quiz_answers: { q1: "A" }, metadata: { note: TYPED } },
      { progress_id: ID, assessment_id: "checklist", metadata: { checked: { [TYPED]: true, "ล้างมือ": TYPED }, note: TYPED } },
      { progress_id: ID, assessment_id: "text", quiz_answers: { q1: TYPED }, metadata: { note: TYPED } },
      { progress_id: ID, assessment_id: "text", text_answer: TYPED },
      { progress_id: ID, assessment_id: "text", file_urls: [{ url: TYPED }] },
    ],
  },
  "pathlab/enroll": {
    click: { seedId: ID },
    smuggled: [{ seedId: ID, whyJoined: TYPED }, { seedId: ID, whyJoined: TYPED, restart: true }, { seedId: ID, note: TYPED }],
  },
  "pathlab/npc-conversations/choice": {
    click: { progress_id: ID, choice_id: ID },
    smuggled: [{ progress_id: ID, choice_id: ID, note: TYPED }],
  },
  "pathlab/progress": {
    click: { enrollmentId: ID, activityId: ID, action: "complete" },
    smuggled: [{ enrollmentId: ID, activityId: ID, action: "complete", note: TYPED, elapsedSeconds: TYPED }, { enrollmentId: ID, activityId: ID, action: TYPED }],
  },
  "pathlab/reflect": {
    click: reflection,
    smuggled: [
      { ...reflection, decision: TYPED },
      { ...reflection, timeSpentMinutes: TYPED },
      { ...reflection, openResponse: TYPED },
      { ...reflection, extraPromptResponses: { q: { text: TYPED } } },
      { ...quit, exitReflection: { ...quit.exitReflection, reasonCategory: TYPED } },
      { ...quit, exitReflection: { ...quit.exitReflection, interestChange: TYPED } },
      { ...quit, exitReflection: { ...quit.exitReflection, openResponse: TYPED } },
      { ...end, endReflection: { ...end.endReflection, wouldExploreDeeper: TYPED } },
      { ...end, endReflection: { ...end.endReflection, overallInterest: TYPED } },
      { ...end, endReflection: { ...end.endReflection, fitLevel: TYPED } },
      { ...end, endReflection: { ...end.endReflection, surpriseResponse: TYPED } },
    ],
  },
  trials: { click: { seedId: ID }, smuggled: [{ seedId: ID, note: TYPED }, { seedId: TYPED }] },
};
