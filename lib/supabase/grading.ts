import { createClient } from "@/utils/supabase/client";
import { fetchShownProfiles } from "@/lib/profile/fetchShownProfiles";
import { SubmissionGrade, Grade } from "@/types/map";
import { isAbortError } from "./errors";

// --- Grading Functions ---

export type SubmissionWithDetails = {
  id: string;
  submitted_at: string;
  text_answer: string | null;
  file_urls: string[] | null; // Changed from file_url to file_urls
  image_url: string | null;
  quiz_answers: Record<string, string> | null;
  metadata: Record<string, any> | null;
  student_node_progress: {
    id: string;
    status: string;
    profiles: {
      id: string;
      username: string;
      avatar_url: string | null;
    };
  };
  node_assessments: {
    assessment_type: string;
    is_graded: boolean;
    map_nodes: {
      id: string;
      title: string;
      map_id: string;
    };
    /**
     * Quiz questions for this assessment, if any. Joined on demand so the
     * instructor sees the question text alongside the student's answer;
     * without it the grader is guessing what was asked.
     */
    quiz_questions?: {
      id: string;
      question_text: string;
      options: unknown | null;
      correct_option: string | null;
    }[];
  };
  submission_grades: {
    grade: string;
    comments: string | null;
    rating: number | null;
    points_awarded: number | null;
    graded_at: string;
    graded_by?: string | null; // User ID of the grader
  }[];
};

export const getSubmissionsForMap = async (
  mapId: string
): Promise<SubmissionWithDetails[]> => {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("assessment_submissions")
    .select(
      `
      *,
      student_node_progress (
        id,
        status,
        user_id
      ),
      node_assessments!inner (
        id,
        assessment_type,
        is_graded,
        map_nodes!inner (
          id,
          title,
          map_id
        ),
        quiz_questions (
          id,
          question_text,
          options,
          correct_option
        )
      ),
      submission_grades (
        id,
        grade,
        rating,
        points_awarded,
        comments,
        graded_at,
        graded_by
      )
    `
    )
    .eq("node_assessments.map_nodes.map_id", mapId)
    .order("submitted_at", { ascending: false });

  if (error) {
    // Polling and remounts (React StrictMode, Fast Refresh, parent re-renders)
    // frequently cancel the in-flight Supabase request. Treat those as a
    // no-op rather than a user-visible "Could not fetch submissions" error.
    // Matches the convention used in lib/supabase/auth-client.ts.
    if (isAbortError(error)) {
      console.warn("[grading] Submissions fetch aborted:", error);
      return [];
    }
    console.error("Error fetching submissions:", error);
    throw new Error("Could not fetch submissions for this map.");
  }

  // Defensive filter: only include submissions where node_assessments.map_nodes.map_id matches mapId
  const safeData = (data || []).filter(
    (s) => s?.node_assessments?.map_nodes?.map_id === mapId
  );
  const shownProfile = await fetchShownProfiles(
    safeData.map((s) => s.student_node_progress?.user_id)
  );
  return safeData.map((s) => {
    const progress = s.student_node_progress;
    if (!progress) return s;
    const { id, shown_username, avatar_url } = shownProfile(progress.user_id);
    return {
      ...s,
      student_node_progress: {
        ...progress,
        profiles: { id, username: shown_username, avatar_url },
      },
    };
  });
};

export const gradeSubmission = async (
  submissionId: string,
  grade: Grade,
  comments: string | null,
  rating: number | null,
  userId: string,
  progressId: string,
  pointsAwarded: number | null = null
): Promise<SubmissionGrade> => {
  const supabase = createClient();

  console.log("gradeSubmission called with:", {
    submissionId,
    grade,
    comments,
    rating,
    userId,
    progressId,
    pointsAwarded,
  });

  try {
    // Step 1: Enhanced input validation
    if (!submissionId || !grade || !userId || !progressId) {
      throw new Error("Missing required parameters for grading");
    }

    // Validate grade value explicitly
    if (grade !== "pass" && grade !== "fail") {
      throw new Error(
        `Invalid grade value: "${grade}". Must be exactly 'pass' or 'fail'`
      );
    }

    // Validate rating to match DB constraint: integer between 1 and 5, or null
    if (rating !== null && rating !== undefined) {
      const numRating = Number(rating);
      if (isNaN(numRating)) {
        throw new Error(
          `Invalid rating value: ${rating}. Must be a valid number or null`
        );
      }

      if (!Number.isInteger(numRating)) {
        throw new Error(
          `Invalid rating value: ${rating}. Rating must be an integer between 1 and 5`
        );
      }

      if (numRating < 1 || numRating > 5) {
        throw new Error(
          `Invalid rating value: ${rating}. Must be between 1 and 5, or null`
        );
      }

      rating = numRating; // Ensure it's a proper integer
    } else {
      rating = null; // Explicitly set to null
    }

    // Validate points_awarded
    if (pointsAwarded !== null && pointsAwarded !== undefined) {
      const numPoints = Number(pointsAwarded);
      if (isNaN(numPoints)) {
        throw new Error(
          `Invalid points_awarded value: ${pointsAwarded}. Must be a valid number or null`
        );
      }

      if (!Number.isInteger(numPoints)) {
        throw new Error(
          `Invalid points_awarded value: ${pointsAwarded}. Must be an integer`
        );
      }

      if (numPoints < 0) {
        throw new Error(
          `Invalid points_awarded value: ${pointsAwarded}. Must be non-negative`
        );
      }

      pointsAwarded = numPoints; // Ensure it's a proper integer
    } else {
      pointsAwarded = null; // Explicitly set to null
    }

    // Step 2: Check if submission exists and validate progress_id
    const { data: existingSubmission, error: submissionCheckError } =
      await supabase
        .from("assessment_submissions")
        .select("id, progress_id")
        .eq("id", submissionId)
        .single();

    if (submissionCheckError) {
      console.error(
        "Error checking submission existence:",
        submissionCheckError
      );
      throw new Error(`Submission not found: ${submissionCheckError.message}`);
    }

    if (existingSubmission.progress_id !== progressId) {
      throw new Error(
        `Progress ID mismatch. Expected: ${progressId}, Got: ${existingSubmission.progress_id}`
      );
    }

    // Step 3: Check for existing grades (for regrading handling)
    const { data: existingGrades } = await supabase
      .from("submission_grades")
      .select("id, grade, graded_at")
      .eq("submission_id", submissionId)
      .order("graded_at", { ascending: false });

    if (existingGrades && existingGrades.length > 0) {
      console.log(
        `Found ${existingGrades.length} existing grades for submission ${submissionId}`
      );
      console.log("Most recent grade:", existingGrades[0]);
      console.log("This will be a regrade - creating new grade entry");
    }

    // Step 4: Create the grade entry (always create new entry for regrading history)
    const gradePayload = {
      submission_id: submissionId,
      graded_by: userId,
      grade: grade as "pass" | "fail",
      comments: comments || null,
      rating: rating,
      points_awarded: pointsAwarded,
    };

    console.log("Creating grade with payload:", gradePayload);

    const { data: gradeData, error: gradeError } = await supabase
      .from("submission_grades")
      .insert([gradePayload])
      .select()
      .single();

    if (gradeError) {
      console.error("Error creating grade - Full error object:", {
        error: gradeError,
        code: gradeError.code,
        message: gradeError.message,
        details: gradeError.details,
        hint: gradeError.hint,
        payload: gradePayload,
      });

      // Handle specific error cases
      if (gradeError.code === "23503") {
        throw new Error(
          "Foreign key constraint violation - invalid submission or user ID"
        );
      } else if (gradeError.code === "42501") {
        throw new Error("Permission denied - insufficient database privileges");
      } else if (gradeError.code === "23514") {
        const errorMsg = gradeError.message || "";
        if (errorMsg.includes("grade")) {
          throw new Error(
            `Invalid grade value. Database expects 'pass' or 'fail', received: "${grade}"`
          );
        } else if (errorMsg.includes("rating")) {
          throw new Error(
            `Invalid rating value. Database expects 1-5 or null, received: ${rating}`
          );
        } else if (errorMsg.includes("points_awarded")) {
          throw new Error(
            `Invalid points_awarded value. Database expects non-negative integer or null, received: ${pointsAwarded}`
          );
        } else if (errorMsg.includes("student_node_progress_status_check")) {
          throw new Error(
            `Progress status constraint violation. This is likely due to the database trigger.`
          );
        } else {
          throw new Error(`Check constraint violation: ${errorMsg}`);
        }
      } else {
        throw new Error(
          `Database error: ${gradeError.message} (Code: ${gradeError.code})`
        );
      }
    }

    if (!gradeData) {
      throw new Error("Grade created but no data returned from database");
    }

    console.log("Grade created successfully:", gradeData);

    // Step 5: Verify the trigger updated the progress status correctly
    const { data: updatedProgress, error: progressCheckError } = await supabase
      .from("student_node_progress")
      .select("status")
      .eq("id", progressId)
      .single();

    if (progressCheckError) {
      console.error("Error checking progress update:", progressCheckError);
      console.warn("Grade created but could not verify progress update");
    } else {
      const expectedStatus = grade === "pass" ? "passed" : "failed";
      if (updatedProgress.status === expectedStatus) {
        console.log(
          `Progress status successfully updated to: ${updatedProgress.status}`
        );
      } else {
        console.warn(
          `Progress status is ${updatedProgress.status}, expected ${expectedStatus}`
        );
      }
    }

    return gradeData;
  } catch (error) {
    console.error("gradeSubmission failed with error:", error);

    if (error instanceof Error) {
      throw error;
    } else {
      throw new Error(
        `Unknown error occurred during grading: ${String(error)}`
      );
    }
  }
};

export const getSubmissionGrade = async (
  submissionId: string
): Promise<SubmissionGrade | null> => {
  const supabase = createClient();

  // Validate input
  if (!submissionId || typeof submissionId !== "string") {
    console.warn(
      "Invalid submission ID provided to getSubmissionGrade:",
      submissionId
    );
    return null;
  }

  const { data, error } = await supabase
    .from("submission_grades")
    .select("*")
    .eq("submission_id", submissionId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      // No grade found - this is normal for ungraded submissions
      return null;
    } else if (error.code === "42501" || error.message?.includes("policy")) {
      // Permission denied / RLS policy violation - student doesn't have access to grades
      console.warn(
        "Permission denied accessing grades for submission:",
        submissionId
      );
      return null;
    } else {
      // Other errors - log but don't throw to prevent breaking the UI
      console.warn("Error fetching submission grade:", error);
      console.warn("Submission ID that caused error:", submissionId);
      return null;
    }
  }

  return data || null;
};
