import { useState, useEffect } from "react";
import {
  checkClientAuth,
  type AuthWithRoleResult,
  type UserRole,
} from "@/lib/supabase/auth-client";

/**
 * React hook for authentication with optional role checking
 * Usage:
 * const { user, isAuthenticated, loading } = useAuth();
 * const { user, isAuthenticated, hasRole, loading } = useAuth('instructor');
 */
export function useAuth(requiredRole?: UserRole) {
  const [authState, setAuthState] = useState<
    AuthWithRoleResult & { loading: boolean }
  >({
    user: null,
    isAuthenticated: false,
    hasRole: undefined,
    userRoles: undefined,
    loading: true,
    error: undefined,
  });

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const result = await checkClientAuth(requiredRole);
        setAuthState({
          ...result,
          loading: false,
        });
      } catch (error) {
        console.error("Auth hook error:", error);
        setAuthState({
          user: null,
          isAuthenticated: false,
          hasRole: false,
          userRoles: undefined,
          loading: false,
          error: "Authentication check failed",
        });
      }
    };

    checkAuth();
  }, [requiredRole]);

  return authState;
}


/**
 * Hook for checking admin role
 */
export function useAdmin() {
  return useAuth("admin");
}

/**
 * Hook for checking passion-seed-team role
 */
export function usePassionSeedTeam() {
  return useAuth("passion-seed-team");
}
