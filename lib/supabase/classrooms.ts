import { createClient } from "@/utils/supabase/client";
// import { createClient as createServerClient } from "@/utils/supabase/server";

/**
 * Check if current user has admin role (client-side)
 */
const checkIsAdmin = async (): Promise<boolean> => {
  const supabase = createClient();
  
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return false;
  }

  try {
    const { data: roles, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin");

    if (roleError) {
      console.error("Error checking admin role:", roleError);
      return false;
    }

    return roles && roles.length > 0;
  } catch (error) {
    console.error("Failed to check admin role:", error);
    return false;
  }
};

import { ClassroomError, ClassroomExclusiveMap, ClassroomMapFeature, ClassroomMapFeatureType } from "@/types/classroom";

/**
 * Generates a unique classroom join code
 */
const generateUniqueJoinCode = async (): Promise<string> => {
  const supabase = createClient();
  let attempts = 0;
  const maxAttempts = 10;

  while (attempts < maxAttempts) {
    // Generate 6-character alphanumeric code
    const code = Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase()
      .replace(/[0O1IL]/g, () => {
        const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        return chars[Math.floor(Math.random() * chars.length)];
      });

    console.log("Generated code:", code);
    // Check if code already exists - use count to avoid RLS policy issues
    const { count, error } = await supabase
      .from("classrooms")
      .select("*", { count: "exact", head: true })
      .eq("join_code", code);

    console.log("Join code check:", code, count, error);

    if (!error && count === 0) {
      // Code doesn't exist, we can use it
      return code.padEnd(6, "X").substring(0, 6);
    }

    attempts++;
  }

  throw new Error(
    "Failed to generate unique join code after multiple attempts"
  );
};

// ========================================
// CLASSROOM-EXCLUSIVE MAPS FUNCTIONS
// ========================================

/**
 * Update or add a feature to a classroom-exclusive map
 */
const updateClassroomMapFeature = async (
  mapId: string,
  featureType: ClassroomMapFeatureType,
  featureConfig: Record<string, any> = {},
  isEnabled: boolean = true
): Promise<ClassroomMapFeature> => {
  const supabase = createClient();

  const { data, error } = await supabase.rpc("update_classroom_map_feature", {
    map_uuid: mapId,
    feature_type_param: featureType,
    feature_config_param: featureConfig,
    is_enabled_param: isEnabled,
  });

  if (error) {
    throw new ClassroomError(
      "UPDATE_FAILED",
      `Failed to update classroom map feature: ${error.message}`
    );
  }

  return data;
};

/**
 * Convert an existing map to classroom-exclusive
 */
export const convertMapToClassroomExclusive = async (
  mapId: string,
  classroomId: string
): Promise<ClassroomExclusiveMap> => {
  const supabase = createClient();

  // Verify user has permission to convert this map
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new ClassroomError("AUTH_ERROR", "User must be authenticated");
  }

  // Check if user is admin
  const isAdmin = await checkIsAdmin();

  // Verify the map exists and user is the creator OR user is admin
  let map;
  let mapError;

  if (isAdmin) {
    // Admin can convert any map
    const result = await supabase
      .from("learning_maps")
      .select("*")
      .eq("id", mapId)
      .single();
    map = result.data;
    mapError = result.error;
  } else {
    // Regular users can only convert their own maps
    const result = await supabase
      .from("learning_maps")
      .select("*")
      .eq("id", mapId)
      .eq("creator_id", user.id)
      .single();
    map = result.data;
    mapError = result.error;
  }

  if (mapError) {
    throw new ClassroomError(
      "CONVERT_FAILED",
      `Map not found or insufficient permissions: ${mapError.message}`
    );
  }

  if (map.map_type === "classroom_exclusive") {
    throw new ClassroomError(
      "CONVERT_FAILED",
      "Map is already classroom-exclusive"
    );
  }

  // Update the map to be classroom-exclusive
  const { data: updatedMap, error: updateError } = await supabase
    .from("learning_maps")
    .update({
      map_type: "classroom_exclusive",
      parent_classroom_id: classroomId,
      visibility: "private", // Classroom-exclusive maps are always private
    })
    .eq("id", mapId)
    .select()
    .single();

  if (updateError) {
    throw new ClassroomError(
      "CONVERT_FAILED",
      `Failed to convert map: ${updateError.message}`
    );
  }

  // Get node count for the response
  const { count: nodeCount } = await supabase
    .from("map_nodes")
    .select("*", { count: "exact", head: true })
    .eq("map_id", mapId);

  return {
    ...updatedMap,
    node_count: nodeCount || 0,
    features: [], // New classroom-exclusive map starts with no features
  };
};
