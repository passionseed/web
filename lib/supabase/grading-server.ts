import { profileFacts } from "@/lib/profile/profileFacts";
import { createClient } from "@/utils/supabase/server";
import { withShownUsername, type UsernameFacts } from "@/lib/profile/shownUsername";
import { SubmissionWithDetails } from "./grading";

export const getSubmissionsForMapServer = async (
  mapId: string,
  viewerId?: string
): Promise<SubmissionWithDetails[]> => {
  const supabase = await createClient();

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
      node_assessments (
        id,
        assessment_type,
        is_graded,
        map_nodes (
          id,
          title,
          map_id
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
    console.error("Error fetching submissions:", error);
    throw new Error("Could not fetch submissions for this map.");
  }

  // Defensive filter: only include submissions where node_assessments.map_nodes.map_id matches mapId
  const safeData = (data || []).filter(
    (s) => s?.node_assessments?.map_nodes?.map_id === mapId
  );
  // Hide generated usernames here, before the rows are sent to the browser.
  const { data: people } = await profileFacts(safeData.map((s) => s.student_node_progress?.user_id));
  return safeData.map((s) => {
    const progress = s.student_node_progress;
    if (!progress) return s;
    const { id, username, email, is_onboarded } = people.find((p) => p.id === progress.user_id) ?? { id: progress.user_id };
    const profile: UsernameFacts = { id, username, email, is_onboarded };
    return {
      ...s,
      student_node_progress: {
        ...progress,
        profiles: withShownUsername(profile, { viewerId }),
      },
    };
  });
};
