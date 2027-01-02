import { createClient } from "@/utils/supabase/client";
import { withShownUsername } from "@/lib/profile/shownUsername";
import { ClassroomError } from "@/types/classroom";
import type { AssignmentGroupWithProgress } from "@/types/classroom";

/**
 * Gets detailed progress for a specific group
 */
const getGroupWithProgress = async (
  groupId: string
): Promise<AssignmentGroupWithProgress> => {
  const supabase = createClient();

  // Get group basic info
  const { data: group, error: groupError } = await supabase
    .from("assignment_groups")
    .select(`
      id,
      classroom_id,
      name,
      description,
      color,
      max_members,
      created_by,
      created_at,
      updated_at,
      is_active
    `)
    .eq("id", groupId)
    .single();

  if (groupError || !group) {
    throw new ClassroomError("GROUP_NOT_FOUND", groupError?.message || "Group not found");
  }

  // Get group members with profiles
  const { data: members, error: membersError } = await supabase
    .from("assignment_group_members")
    .select(`
      id,
      group_id,
      user_id,
      role,
      joined_at,
      added_by,
      profiles (
        id,
        username,
        full_name,
        email,
        is_onboarded
      )
    `)
    .eq("group_id", groupId);

  if (membersError) {
    throw new ClassroomError("FETCH_MEMBERS_FAILED", membersError.message);
  }

  // Get group assignments
  const { data: assignments, error: assignmentsError } = await supabase
    .from("assignment_group_assignments")
    .select(`
      id,
      assignment_id,
      due_date,
      instructions,
      classroom_assignments (
        id,
        title,
        description
      )
    `)
    .eq("group_id", groupId);

  if (assignmentsError) {
    throw new ClassroomError("FETCH_ASSIGNMENTS_FAILED", assignmentsError.message);
  }

  // ⚡ Bolt: Fetch all enrollments for all members at once to avoid N+1 queries
  let allEnrollments: any[] = [];
  const memberIds = members?.map((m: any) => m.user_id) || [];

  if (assignments && assignments.length > 0 && memberIds.length > 0) {
    const assignmentIds = assignments.map(a => a.assignment_id);
    const { data: enrollmentsData, error: enrollmentsError } = await supabase
      .from("assignment_enrollments")
      .select(`
        user_id,
        assignment_id,
        status,
        completion_percentage,
        completed_at
      `)
      .in("user_id", memberIds)
      .in("assignment_id", assignmentIds);

    if (!enrollmentsError && enrollmentsData) {
      allEnrollments = enrollmentsData;
    }
  }

  // Get progress for each member
  const membersWithProgress = members?.map((member: any) => {
    let progress;

    if (assignments && assignments.length > 0) {
      // ⚡ Bolt: Filter enrollments from the batched query results
      const memberEnrollments = allEnrollments.filter(e => e.user_id === member.user_id);

      if (memberEnrollments) {
        const completedAssignments = memberEnrollments.filter(e => e.status === "completed").length;
        const totalCompletion = memberEnrollments.reduce((sum, e) => sum + (e.completion_percentage || 0), 0);
        const averageCompletion = memberEnrollments.length > 0 ? totalCompletion / memberEnrollments.length : 0;

        progress = {
          completion_percentage: averageCompletion,
          status: memberEnrollments.some(e => e.status === "completed") ? "completed" :
                  memberEnrollments.some(e => e.status === "submitted") ? "submitted" :
                  memberEnrollments.some(e => e.status === "in_progress") ? "in_progress" : "assigned",
          completed_nodes: completedAssignments,
          total_nodes: assignments.length,
          last_activity: memberEnrollments.length > 0
            ? memberEnrollments.reduce((latest, e) =>
                (e.completed_at && e.completed_at > latest) ? e.completed_at : latest, "" as string)
            : undefined
        };
      }
    }

    // Handle both array and object cases
    const profile = member.profiles?.[0] || member.profiles;

    return {
      ...member,
      // Classmates can call this, so the email stays out as well.
      profiles: withShownUsername({ ...profile, id: member.user_id }),
      progress
    };
  }) || [];

  // Calculate overall progress
  const allProgress = membersWithProgress
    .filter((m: any) => m.progress)
    .map((m: any) => m.progress!);
  
  const totalCompletion = allProgress.reduce((sum: any, p: any) => sum + p.completion_percentage, 0);
  const averageCompletion = allProgress.length > 0 ? totalCompletion / allProgress.length : 0;
  const submittedAssignments = allProgress.filter((p: any) => p.status === "submitted" || p.status === "completed").length;

  return {
    ...group,
    members: membersWithProgress,
    overall_progress: {
      completion_percentage: averageCompletion,
      average_score: averageCompletion,
      submitted_assignments: submittedAssignments,
      total_assignments: assignments?.length || 0,
      active_members: membersWithProgress.filter((m: any) => m.progress && m.progress.completion_percentage > 0).length
    }
  };
};

/**
 * Grades an individual submission
 */
export const gradeSubmission = async (
  submissionId: string,
  grade: "pass" | "fail",
  comments: string,
  _fileAttachment: any = null,
  graderId: string,
  progressId: string,
  pointsAwarded?: number
): Promise<void> => {
  const supabase = createClient();

  try {
    // First, try to delete any existing grade for this submission
    await supabase
      .from("submission_grades")
      .delete()
      .eq("submission_id", submissionId);

    // Insert the new grade
    const { error: gradeError } = await supabase
      .from("submission_grades")
      .insert([{
        submission_id: submissionId,
        graded_by: graderId,
        grade: grade,
        points_awarded: pointsAwarded || null,
        comments: comments || null,
        graded_at: new Date().toISOString()
      }]);

    if (gradeError) {
      console.error("Error inserting grade:", {
        message: gradeError.message,
        details: gradeError.details,
        hint: gradeError.hint,
        code: gradeError.code
      });
      console.error("Grade data:", {
        submission_id: submissionId,
        graded_by: graderId,
        grade: grade,
        points_awarded: pointsAwarded || null,
        comments: comments || null
      });
      throw new Error(`Could not create grade: ${gradeError.message}`);
    }

    // Update the student progress status based on the grade (optional - don't fail if this doesn't work)
    try {
      const newStatus = grade === "pass" ? "passed" : "failed";
      
      console.log("🔄 Attempting to update progress status:", {
        progressId: progressId,
        newStatus: newStatus
      });
      
      const { error: progressError } = await supabase
        .from("student_node_progress")
        .update({ status: newStatus })
        .eq("id", progressId);

      if (progressError) {
        // This is likely an RLS policy issue - log it but don't fail the grading
        console.warn("⚠️ Could not update progress status (likely RLS policy):", progressError);
        console.warn("💡 Grade was created successfully - progress update is optional");
      } else {
        console.log("✅ Progress status updated successfully");
      }
    } catch (progressUpdateError) {
      console.warn("⚠️ Progress update failed:", progressUpdateError);
      console.warn("💡 This doesn't affect the grade - grading was successful");
    }

    console.log("✅ Successfully graded submission:", submissionId);
  } catch (error: any) {
    console.error("Error in gradeSubmission:", error);
    throw error;
  }
};

/**
 * Gets progress for a specific group (alias for getGroupWithProgress for API compatibility)
 */
export const getGroupProgress = async (
  groupId: string
): Promise<AssignmentGroupWithProgress> => {
  return getGroupWithProgress(groupId);
};