export type SeedType = "collaborative" | "pathlab";

export type PathEnrollmentStatus = "active" | "paused" | "quit" | "explored";

export type PathReflectionDecision =
  | "continue_now"
  | "continue_tomorrow"
  | "pause"
  | "quit"
  | "final_reflection";

export type PathExitReasonCategory =
  | "boring"
  | "confusing"
  | "stressful"
  | "not_me";

export type PathExitInterestChange = "more" | "less" | "same";

export type PathWouldExploreDeeper = "yes" | "maybe" | "no";

export interface Path {
  id: string;
  seed_id: string;
  total_days: number;
  created_by: string;
  created_at: string;
}

export interface PathDay {
  id: string;
  path_id: string;
  day_number: number;
  title: string | null;
  context_text: string;
  reflection_prompts: string[];
  node_ids: string[];  // Legacy field - kept for backward compatibility
  created_at: string;
  // Migration tracking fields
  migrated_from_nodes?: boolean;
  migration_completed_at?: string | null;
}

export interface PathEnrollment {
  id: string;
  user_id: string;
  path_id: string;
  current_day: number;
  status: PathEnrollmentStatus;
  why_joined: string | null;
  enrolled_at: string;
  completed_at: string | null;
}

export interface PathExitReflection {
  id: string;
  enrollment_id: string;
  trigger_day: number;
  reason_category: PathExitReasonCategory;
  interest_change: PathExitInterestChange;
  open_response: string | null;
  created_at: string;
}

export interface PathEndReflection {
  id: string;
  enrollment_id: string;
  overall_interest: number;
  fit_level: number;
  surprise_response: string | null;
  would_explore_deeper: PathWouldExploreDeeper;
  created_at: string;
}

export interface PathTrendPoint {
  day_number: number;
  energy_level: number;
  confusion_level: number;
  interest_level: number;
  time_spent_minutes: number | null;
}

/**
 * Measured effort and work quality — the aptitude axis.
 *
 * Reflections answer "did they enjoy it". This answers "were they any good at
 * it", which no part of the report could previously express.
 */
export interface PathPerformanceSummary {
  activities_total: number;
  activities_completed: number;
  /** Measured on-task time, distinct from the self-reported reflection figure */
  measured_time_minutes: number;
  /** Revisits beyond the first open — voluntary return is a fit signal */
  revisit_count: number;
  submissions_total: number;
  submissions_scored: number;
  /** Percentage across all scored submissions, or null when nothing is scored */
  average_score_pct: number | null;
  /** Resubmissions beyond the first attempt — revision effort */
  total_attempts: number;
}

export interface PathReportData {
  seed_title: string;
  student_name: string | null;
  status: PathEnrollmentStatus;
  days_completed: number;
  total_days: number;
  total_time_minutes: number;
  trend: PathTrendPoint[];
  exit_reflection: PathExitReflection | null;
  end_reflection: PathEndReflection | null;
  performance: PathPerformanceSummary | null;
}

// =====================================================
// RE-EXPORT PATHLAB CONTENT TYPES
// New content system types (separated from maps/nodes)
// =====================================================
export type {
  // PathActivityType removed - use content_type or assessment_type instead
  PathContentType,
  PathAssessmentType,
  PathActivityProgressStatus,
  PathActivity,
  PathContent,
  PathAssessment,
  PathQuizQuestion,
  PathActivityProgress,
  PathAssessmentSubmission,
  PathDayWithActivities,
  FullPathActivity,
  PathActivityWithProgress,
  CreatePathActivityInput,
  UpdatePathActivityInput,
  CreatePathContentInput,
  UpdatePathContentInput,
  CreatePathAssessmentInput,
  UpdatePathAssessmentInput,
  SubmitPathAssessmentInput,
  MigrationResult,
  MigrationStatus,
  PathMigrationDetails,
  PathContentMetadata,
  PathAssessmentMetadata,
  BuilderDay,
  BuilderMode,
  PathActivitiesResponse,
  PathActivityResponse,
  MigrationResponse,
} from './pathlab-content';
