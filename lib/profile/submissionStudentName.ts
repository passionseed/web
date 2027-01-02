import { neutralName } from "./shownUsername";

interface SubmissionWithStudent {
  student_node_progress?: {
    profiles?: { id?: string | null; username?: string | null } | null;
  } | null;
}

/** The student's name on grading screens. Never empty, so it is safe to slice. */
export function submissionStudentName(submission: SubmissionWithStudent): string {
  const profile = submission.student_node_progress?.profiles;
  return profile?.username?.trim() || neutralName(profile?.id);
}
