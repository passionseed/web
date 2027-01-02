import { createClient } from "@/utils/supabase/client";
import { fetchShownProfiles } from "@/lib/profile/fetchShownProfiles";
import { Community, CreatePostInput, JoinCommunityInput } from "@/types/community";

// Initialize Supabase client
const supabase = createClient();

export const getCommunityBySlug = async (
  slug: string
): Promise<Community | null> => {
  const { data, error } = await supabase
    .from("communities")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error) return null;
  return data as Community;
};

// Membership operations
export const joinCommunity = async (input: JoinCommunityInput) => {
  const { data: existing, error: checkError } = await supabase
    .from("user_communities")
    .select("*")
    .eq("user_id", (await supabase.auth.getUser()).data.user?.id)
    .eq("community_id", input.community_id)
    .single();

  if (checkError && checkError.code !== "PGRST116") {
    throw checkError;
  }

  if (existing) {
    // Already a member, update role if needed
    if (input.role && input.role !== existing.role) {
      const { data, error } = await supabase
        .from("user_communities")
        .update({ role: input.role })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (error) throw error;
      return data;
    }
    return existing;
  }

  // Not a member, create new membership
  const { data, error } = await supabase
    .from("user_communities")
    .insert({
      user_id: (await supabase.auth.getUser()).data.user?.id,
      community_id: input.community_id,
      role: input.role || "member",
    })
    .select("*")
    .single();

  if (error) throw error;
  return data;
};

export const leaveCommunity = async (communityId: string) => {
  const { error } = await supabase
    .from("user_communities")
    .delete()
    .eq("user_id", (await supabase.auth.getUser()).data.user?.id)
    .eq("community_id", communityId);

  if (error) throw error;
  return true;
};

// Post operations
export const createPost = async (input: CreatePostInput) => {
  const { data, error } = await supabase
    .from("community_posts")
    .insert({
      community_id: input.community_id,
      author_id: (await supabase.auth.getUser()).data.user?.id,
      content: input.content,
      type: "text",
    })
    .select("*")
    .single();

  if (error) throw error;

  // Handle media attachments if any
  if (input.media_ids && input.media_ids.length > 0) {
    await supabase
      .from("post_media")
      .update({ post_id: data.id })
      .in("id", input.media_ids);
  }

  return data;
};

export const listCommunityPosts = async (
  communityId: string,
  page = 1,
  limit = 10
) => {
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const { data, error, count } = await supabase
    .from("community_posts")
    .select(
      `
      *,
      author:profiles(id, full_name, avatar_url),
      media:post_media(id, url, type),
      like_count:post_likes(count),
      comment_count:post_comments(count),
      is_liked:post_likes!inner(user_id)
      `,
      { count: "exact" }
    )
    .eq("community_id", communityId)
    .eq("post_likes.user_id", (await supabase.auth.getUser()).data.user?.id)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) throw error;

  const shownProfile = await fetchShownProfiles(
    data.map((post) => post.author_id)
  );

  // Format the response
  const posts = data.map((post) => ({
    ...post,
    author: {
      ...post.author,
      id: post.author_id,
      username: shownProfile(post.author_id).username,
    },
    like_count: post.like_count?.[0]?.count || 0,
    comment_count: post.comment_count?.[0]?.count || 0,
    is_liked: !!post.is_liked,
  }));

  return {
    data: posts,
    count: count || 0,
    page,
    totalPages: Math.ceil((count || 0) / limit),
  };
};

// Like operations
export const toggleLike = async (postId: string) => {
  const userId = (await supabase.auth.getUser()).data.user?.id;
  if (!userId) throw new Error("Not authenticated");

  // Check if already liked
  const { data: existing, error: checkError } = await supabase
    .from("post_likes")
    .select("id")
    .eq("post_id", postId)
    .eq("user_id", userId)
    .single();

  if (existing) {
    // Unlike
    const { error } = await supabase
      .from("post_likes")
      .delete()
      .eq("id", existing.id);

    if (error) throw error;
    return { liked: false };
  } else {
    // Like
    const { error } = await supabase.from("post_likes").insert({
      post_id: postId,
      user_id: userId,
    });

    if (error) throw error;
    return { liked: true };
  }
};
