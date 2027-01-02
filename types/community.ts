import { Database } from '@/lib/supabase/database.types';

export type Community = Database['public']['Tables']['communities']['Row'] & {
  member_count: number;
  is_member?: boolean;
  member_role?: string;
  cover_image_url?: string | null;
  profile_image_url?: string | null;
};

export type CommunityPost = Database['public']['Tables']['community_posts']['Row'] & {
  author: {
    id: string;
    /** null when the author has not picked a username yet. */
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
  };
  media?: {
    id: string;
    url: string;
    type: string;
  }[];
  like_count: number;
  comment_count: number;
  is_liked: boolean;
};

export type CreatePostInput = {
  community_id: string;
  content: string;
  media_ids?: string[];
};

export type JoinCommunityInput = {
  community_id: string;
  role?: 'member' | 'moderator' | 'admin' | 'owner';
};
