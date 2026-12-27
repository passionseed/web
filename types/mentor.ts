export type MentorSessionType = 'healthcare' | 'group';
export type MentorBookingStatus = 'pending' | 'confirmed' | 'cancelled';

export type MentorProfile = {
  id: string;
  user_id: string;
  full_name: string;
  /** ชื่อเล่น: what students call them. Optional. */
  nickname?: string | null;
  email: string;
  profession: string;
  institution: string;
  bio: string;
  photo_url: string | null;
  line_user_id: string | null;
  instagram_url: string | null;
  linkedin_url: string | null;
  website_url: string | null;
  max_hours_per_week: number | null;
  session_type: MentorSessionType;
  is_approved: boolean;
  is_accepting_bookings: boolean;
  created_at: string;
  updated_at: string;
};

export type MentorAvailabilitySlot = {
  id: string;
  mentor_id: string;
  day_of_week: number; // 0=Mon … 6=Sun
  hour: number;        // 0–23
  minute: number;      // 0 or 30
};

export type MentorBooking = {
  id: string;
  mentor_id: string;
  student_id: string | null;
  slot_datetime: string;
  duration_minutes: number;
  status: MentorBookingStatus;
  notes: string | null;
  discord_room: number | null;
  created_at: string;
  cancellation_reason: string | null;
  /** Elemental: the island team that booked (student_id is NULL then). */
  elemental_team_id?: string | null;
  // Joined fields (optional — populated in mentor dashboard queries)
  student_name?: string | null;
  group_name?: string | null;
};

export type MentorTeamAssignment = {
  id: string;
  mentor_id: string;
  team_id: string;
  hackathon_id: string;
  assigned_at: string;
  assigned_by: string | null;
};
