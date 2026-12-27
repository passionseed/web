// Classroom System Types
// Based on the classroom database schema

export interface Classroom {
  id: string; // uuid
  name: string;
  description: string | null;
  instructor_id: string; // uuid
  join_code: string; // 6-8 character unique code
  max_students: number;
  is_active: boolean;
  enable_assignments?: boolean; // toggle for assignment features
  settings?: Record<string, any>; // additional settings as JSONB
  created_at: string; // timestamp with time zone
  updated_at: string; // timestamp with time zone
}

export interface ClassroomAssignment {
  id: string; // uuid
  classroom_id: string; // uuid
  title: string;
  description: string | null;
  instructions: string | null;
  created_by: string; // uuid
  default_due_date: string | null; // timestamp with time zone
  source_map_id: string | null; // uuid - map this assignment was created from
  map_context: string | null; // context about how assignment relates to source map
  is_published: boolean;
  is_active: boolean;
  auto_assign: boolean; // automatically enrolls all current and future students
  created_at: string; // timestamp with time zone
  updated_at: string; // timestamp with time zone
}

export interface AssignmentNode {
  id: string; // uuid
  assignment_id: string; // uuid
  node_id: string; // uuid
  sequence_order: number;
  is_required: boolean;
  created_at: string; // timestamp with time zone
}

interface AssignmentGroup {
  id: string; // uuid
  classroom_id: string; // uuid
  name: string;
  description: string | null;
  color: string; // hex color code
  max_members: number | null; // null means unlimited
  created_by: string; // uuid
  created_at: string; // timestamp with time zone
  updated_at: string; // timestamp with time zone
  is_active: boolean;
}

interface AssignmentGroupMember {
  id: string; // uuid
  group_id: string; // uuid
  user_id: string; // uuid
  role: GroupMemberRole;
  joined_at: string; // timestamp with time zone
  added_by: string | null; // uuid
}

type GroupMemberRole = "leader" | "member";

export interface AssignmentGroupWithProgress extends AssignmentGroup {
  members: (AssignmentGroupMember & {
    profiles: {
      full_name: string | null;
      username: string | null;
      email: string;
    };
    progress?: {
      completion_percentage: number;
      status: AssignmentStatus;
      completed_nodes: number;
      total_nodes: number;
      last_activity?: string;
    };
  })[];
  overall_progress: {
    completion_percentage: number;
    average_score: number | null;
    submitted_assignments: number;
    total_assignments: number;
    active_members: number;
  };
  recent_activity?: {
    user_id: string;
    username: string;
    action: string;
    timestamp: string;
  }[];
}

// ========================================
// CLASSROOM-EXCLUSIVE MAPS TYPES
// ========================================

export type ClassroomMapFeatureType =
  | 'live_collaboration'
  | 'auto_assessment'
  | 'peer_review'
  | 'progress_tracking'
  | 'time_boxed_access'
  | 'custom_branding'
  | 'advanced_analytics';

export interface ClassroomMapFeature {
  id: string;
  map_id: string;
  feature_type: ClassroomMapFeatureType;
  feature_config: Record<string, any>;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface ClassroomExclusiveMap {
  id: string;
  title: string;
  description: string | null;
  creator_id: string;
  parent_classroom_id: string;
  map_type: 'classroom_exclusive';
  created_at: string;
  updated_at: string;
  node_count: number;
  features: ClassroomMapFeature[];
}

export interface AssignmentEnrollment {
  id: string; // uuid
  assignment_id: string; // uuid
  user_id: string; // uuid
  assigned_at: string; // timestamp with time zone
  due_date: string | null; // timestamp with time zone (can override default)
  status: AssignmentStatus;
  completed_at: string | null; // timestamp with time zone
  completion_percentage: number; // 0-100
  notes: string | null; // instructor notes for this student
}

export type AssignmentStatus =
  | "assigned"
  | "in_progress"
  | "submitted"
  | "completed"
  | "overdue";

// New types for classroom-map linking

// Extended types with relations for UI components

// Request/Response types for API

export interface CreateAssignmentRequest {
  classroom_id: string;
  title: string;
  description?: string;
  instructions?: string;
  default_due_date?: string;
  source_map_id?: string; // Optional: map this assignment is based on
  node_ids?: string[]; // IDs of nodes to include (optional for simple creation)
  student_ids?: string[]; // IDs of students to assign to (optional, defaults to all)
  custom_due_dates?: Record<string, string>; // student_id -> due_date overrides
  auto_enroll?: boolean; // Whether to auto-enroll all classroom students
  auto_assign?: boolean; // Whether this assignment auto-enrolls future students
}

export interface CreateAssignmentResponse {
  assignment: ClassroomAssignment;
  nodes_added: number;
  students_enrolled: number;
}

export interface AssignmentProgressStats {
  assignment_id: string;
  total_enrollments: number;
  completed_enrollments: number;
  in_progress_enrollments: number;
  overdue_enrollments: number;
  not_started_enrollments: number;
  average_completion_percentage: number;
  completion_rate: number; // percentage of students who completed
  on_time_completion_rate: number; // percentage who completed before due date
}

// Utility types for forms and UI state

// Error types for better error handling

export class ClassroomError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = "ClassroomError";
  }
}

// Constants
