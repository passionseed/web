import { createClient } from "@/utils/supabase/client";
import { fetchShownProfiles } from "@/lib/profile/fetchShownProfiles";
import type { LeaderboardEntry, PercentileData } from "@/types/seeds";

/**
 * Get leaderboard for a seed room
 * Returns top scoring students based on aggregated submission grades
 */
export async function getSeedRoomLeaderboard(
    roomId: string,
    limit: number = 10
): Promise<LeaderboardEntry[]> {
    const supabase = createClient();

    // The database function also returns the raw username: leave it out.
    const { data, error } = await supabase
        .rpc("get_seed_room_leaderboard", {
            p_room_id: roomId,
            p_limit: limit,
        })
        .select("user_id, full_name, total_points, rank");

    if (error) {
        console.error("Error fetching seed room leaderboard:", {
            message: error.message,
            code: error.code,
            details: error.details,
        });
        return [];
    }

    const rows = (data ?? []) as unknown as Omit<LeaderboardEntry, "username">[];
    const shownProfile = await fetchShownProfiles(rows.map((row) => row.user_id));
    return rows.map((row) => ({
        ...row,
        username: shownProfile(row.user_id).shown_username,
    }));
}

/**
 * Get percentile data for a user in a seed room
 * Only counts students who have completed the seed
 */
export async function getUserSeedPercentile(
    userId: string,
    roomId: string
): Promise<PercentileData | null> {
    const supabase = createClient();

    const { data, error } = await supabase.rpc("get_user_seed_percentile", {
        p_user_id: userId,
        p_room_id: roomId,
    });

    if (error) {
        console.error("Error fetching user seed percentile:", {
            message: error.message,
            details: error.details,
            hint: error.hint,
            code: error.code,
        });
        return null;
    }

    // The function returns an array with one row
    const result = data?.[0];
    if (!result) return null;

    return {
        total_points: result.total_points,
        percentile: parseFloat(result.percentile),
        rank: result.rank,
        total_completers: result.total_completers,
    };
}
