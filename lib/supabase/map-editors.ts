import { createClient } from "@/utils/supabase/client";

export interface MapEditor {
  id: string;
  map_id: string;
  user_id: string;
  granted_by: string;
  granted_at: string;
  profiles?: {
    id: string;
    username: string;
    full_name: string | null;
  };
}

/**
 * Get all editors for a specific map
 */
export async function getMapEditors(mapId: string): Promise<MapEditor[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("map_editors")
    .select(
      `
      id,
      map_id,
      user_id,
      granted_by,
      granted_at,
      profiles:user_id (
        id,
        username,
        full_name
      )
    `
    )
    .eq("map_id", mapId)
    .order("granted_at", { ascending: false });

  if (error) {
    console.error("Error fetching map editors:", error);
    throw new Error("Failed to fetch map editors");
  }

  return data as unknown as MapEditor[];
}

/**
 * Add an editor to a map by email. The server looks the person up.
 */
export async function addMapEditorByEmail(
  mapId: string,
  email: string
): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`/api/maps/${encodeURIComponent(mapId)}/editors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const result = await response.json().catch(() => null);
  return { success: response.ok, message: result?.message ?? "Failed to add editor" };
}

/**
 * Remove an editor from a map
 */
export async function removeMapEditor(
  mapId: string,
  userId: string
): Promise<{ success: boolean; message: string }> {
  const supabase = createClient();

  // First, get the current user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, message: "You must be logged in" };
  }

  // Check if the current user is the creator or has permission
  const { data: mapData, error: mapError } = await supabase
    .from("learning_maps")
    .select("creator_id")
    .eq("id", mapId)
    .single();

  if (mapError || !mapData) {
    return { success: false, message: "Map not found" };
  }

  // Check if user is creator or instructor
  const { data: roleData } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "instructor")
    .single();

  if (mapData.creator_id !== user.id && !roleData) {
    return {
      success: false,
      message: "You don't have permission to remove editors from this map",
    };
  }

  // Remove the editor
  const { error: deleteError } = await supabase
    .from("map_editors")
    .delete()
    .eq("map_id", mapId)
    .eq("user_id", userId);

  if (deleteError) {
    console.error("Error removing editor:", deleteError);
    return { success: false, message: "Failed to remove editor" };
  }

  return { success: true, message: "Editor removed successfully" };
}
