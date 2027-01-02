import { randomBytes } from "crypto";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import type { PathPerformanceSummary, PathReportData } from "@/types/pathlab";
import { getPathEndReflection, getPathExitReflection, getPathReflections } from "./pathlab-reflections";
import { buildPathReportTemplate } from "@/lib/pathlab/report-template";
import {
  SHOWN_USERNAME_COLUMNS,
  visibleUsername,
  withShownUsername,
  type UsernameFacts,
} from "@/lib/profile/shownUsername";

/** Null when there is no name to share: the report then says "Student". */
function reportStudentName(profile: UsernameFacts | null): string | null {
  return profile && (profile.full_name || visibleUsername(profile));
}

function createShareToken() {
  return randomBytes(16).toString("hex");
}

/**
 * Aggregate the measured-performance side of a report.
 *
 * Returns null when the enrollment has no activity progress at all, so callers
 * can distinguish "no aptitude data" from "scored zero".
 */
async function buildPathPerformanceSummary(
  enrollmentId: string
): Promise<PathPerformanceSummary | null> {
  const supabase = await createClient();

  const { data: progressRows } = await supabase
    .from("path_activity_progress")
    .select("id, status, time_spent_seconds, visit_count")
    .eq("enrollment_id", enrollmentId);

  const progress = progressRows || [];
  if (progress.length === 0) {
    return null;
  }

  const progressIds = progress.map((row: any) => row.id);

  const { data: submissionRows } = await supabase
    .from("path_assessment_submissions")
    .select("score, max_score, attempt_count")
    .in("progress_id", progressIds);

  const submissions = submissionRows || [];
  const scored = submissions.filter(
    (row: any) =>
      typeof row.score === "number" &&
      typeof row.max_score === "number" &&
      row.max_score > 0
  );

  // Average of per-submission percentages: a 40-point assessment should not
  // outweigh a 5-point one when judging consistency
  const averageScorePct = scored.length
    ? Math.round(
        (scored.reduce(
          (sum: number, row: any) => sum + row.score / row.max_score,
          0
        ) /
          scored.length) *
          100
      )
    : null;

  const totalSeconds = progress.reduce(
    (sum: number, row: any) => sum + (row.time_spent_seconds || 0),
    0
  );

  return {
    activities_total: progress.length,
    activities_completed: progress.filter(
      (row: any) => row.status === "completed"
    ).length,
    measured_time_minutes: Math.round(totalSeconds / 60),
    revisit_count: progress.reduce(
      (sum: number, row: any) => sum + Math.max((row.visit_count || 0) - 1, 0),
      0
    ),
    submissions_total: submissions.length,
    submissions_scored: scored.length,
    average_score_pct: averageScorePct,
    total_attempts: submissions.reduce(
      (sum: number, row: any) => sum + (row.attempt_count || 1),
      0
    ),
  };
}

export async function getSeedPathEnrollments(seedId: string) {
  const supabase = await createClient();
  const { data: paths, error: pathError } = await supabase
    .from("paths")
    .select("id, seed_id, total_days")
    .eq("seed_id", seedId);

  if (pathError) {
    throw new Error(pathError.message);
  }

  const pathIds = (paths || []).map((path) => path.id);
  if (pathIds.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from("path_enrollments")
    .select("*")
    .in("path_id", pathIds)
    .order("enrolled_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  const pathById = (paths || []).reduce((acc: Record<string, any>, path: any) => {
    acc[path.id] = path;
    return acc;
  }, {});

  const enrollments = (data || []).map((enrollment: any) => ({
    ...enrollment,
    path: pathById[enrollment.path_id] || null,
  }));
  const userIds = enrollments.map((item: any) => item.user_id);

  let profileById: Record<string, any> = {};
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select(SHOWN_USERNAME_COLUMNS)
      .in("id", userIds);

    profileById = (profiles || []).reduce((acc: Record<string, any>, profile: any) => {
      acc[profile.id] = withShownUsername(profile);
      return acc;
    }, {});
  }

  return enrollments.map((enrollment: any) => ({
    ...enrollment,
    profile: profileById[enrollment.user_id] || null,
  }));
}

export async function getSeedEnrollmentDetail(seedId: string, enrollmentId: string) {
  const supabase = await createClient();

  const { data: enrollment, error: enrollmentError } = await supabase
    .from("path_enrollments")
    .select(
      `
      *,
      path:paths(
        *,
        seed:seeds(*)
      )
    `
    )
    .eq("id", enrollmentId)
    .single();

  if (enrollmentError || !enrollment) {
    throw new Error(enrollmentError?.message || "Enrollment not found");
  }

  if (enrollment.path?.seed_id !== seedId) {
    throw new Error("Enrollment does not belong to this seed");
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select(SHOWN_USERNAME_COLUMNS)
    .eq("id", enrollment.user_id)
    .maybeSingle();
  const profile = profileRow && withShownUsername(profileRow);

  const reflections = await getPathReflections(enrollmentId);
  const exitReflection = await getPathExitReflection(enrollmentId);
  const endReflection = await getPathEndReflection(enrollmentId);
  const performance = await buildPathPerformanceSummary(enrollmentId);

  const totalTimeMinutes = reflections.reduce((sum, reflection) => {
    return sum + (reflection.time_spent_minutes || 0);
  }, 0);

  const reportData: PathReportData = {
    seed_title: enrollment.path.seed.title,
    student_name: reportStudentName(profileRow),
    status: enrollment.status,
    days_completed: reflections.length,
    total_days: enrollment.path.total_days,
    total_time_minutes: totalTimeMinutes,
    trend: reflections.map((reflection) => ({
      day_number: reflection.day_number,
      energy_level: reflection.energy_level,
      confusion_level: reflection.confusion_level,
      interest_level: reflection.interest_level,
      time_spent_minutes: reflection.time_spent_minutes,
    })),
    exit_reflection: exitReflection,
    end_reflection: endReflection,
    performance,
  };

  return {
    enrollment,
    profile,
    reflections,
    exitReflection,
    endReflection,
    performance,
    reportData,
  };
}

async function buildPathReportData(enrollmentId: string): Promise<PathReportData> {
  const supabase = await createClient();

  const { data: enrollment, error: enrollmentError } = await supabase
    .from("path_enrollments")
    .select(
      `
      *,
      path:paths(
        *,
        seed:seeds(*)
      )
    `
    )
    .eq("id", enrollmentId)
    .single();

  if (enrollmentError || !enrollment) {
    throw new Error(enrollmentError?.message || "Enrollment not found");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(SHOWN_USERNAME_COLUMNS)
    .eq("id", enrollment.user_id)
    .maybeSingle();

  const reflections = await getPathReflections(enrollmentId);
  const exitReflection = await getPathExitReflection(enrollmentId);
  const endReflection = await getPathEndReflection(enrollmentId);
  const performance = await buildPathPerformanceSummary(enrollmentId);

  const totalTimeMinutes = reflections.reduce((sum, reflection) => {
    return sum + (reflection.time_spent_minutes || 0);
  }, 0);

  return {
    seed_title: enrollment.path.seed.title,
    student_name: reportStudentName(profile),
    status: enrollment.status,
    days_completed: reflections.length,
    total_days: enrollment.path.total_days,
    total_time_minutes: totalTimeMinutes,
    trend: reflections.map((reflection) => ({
      day_number: reflection.day_number,
      energy_level: reflection.energy_level,
      confusion_level: reflection.confusion_level,
      interest_level: reflection.interest_level,
      time_spent_minutes: reflection.time_spent_minutes,
    })),
    exit_reflection: exitReflection,
    end_reflection: endReflection,
    performance,
  };
}

export async function createPathReport(params: {
  enrollmentId: string;
  generatedBy: string;
  reportText?: string | null;
}) {
  const supabase = await createClient();
  const reportData = await buildPathReportData(params.enrollmentId);
  const normalizedText = params.reportText?.trim();

  const payload = {
    enrollment_id: params.enrollmentId,
    generated_by: params.generatedBy,
    report_data: reportData,
    report_text: normalizedText || buildPathReportTemplate(reportData),
    share_token: createShareToken(),
  };

  const { data, error } = await supabase
    .from("path_reports")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getReportByToken(shareToken: string) {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .from("path_reports")
    .select(
      `
      *,
      enrollment:path_enrollments(
        *,
        path:paths(
          *,
          seed:seeds(*)
        )
      )
    `
    )
    .eq("share_token", shareToken)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  const userId = (data as any).enrollment?.user_id;
  if (!userId) {
    return data;
  }

  const { data: profile } = await adminClient
    .from("profiles")
    .select("id, full_name")
    .eq("id", userId)
    .maybeSingle();

  return {
    ...data,
    profile: profile || null,
  };
}
