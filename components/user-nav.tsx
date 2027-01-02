"use client";

import { useState, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/utils/supabase/client";
import { isAbortError } from "@/lib/supabase/errors";
import {
  LogOut,
  Settings,
  User,
  Leaf,
  MessageCircle,
  Shield,
  LayoutDashboard,
  PenTool,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/brand/Wordmark";
import { highAnuphan } from "@/components/shift/high/fonts";
import { loginPath } from "@/lib/auth/loginPath";
import { useAdmin, usePassionSeedTeam } from "@/hooks/use-auth";

import styles from "./app-header.module.css";

interface UserProfile {
  avatar_url: string | null;
  full_name: string | null;
  username: string;
}

interface UserNavProps {
  user: any;
}

export function UserNav({ user }: UserNavProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const supabase = createClient();
  const pathname = usePathname();
  const { hasRole: isAdmin } = useAdmin();
  const { hasRole: isPSTeam } = usePassionSeedTeam();

  useEffect(() => {
    if (user?.id) {
      fetchProfile();

      // Subscribe to profile changes. The channel name must be unique per
      // mount: supabase.channel() returns the existing channel for a reused
      // name, and adding .on() to an already-subscribed channel throws. That
      // happens when two UserNavs are on the page, or on a quick remount
      // before removeChannel() has finished.
      const channelName = `profile-changes:${user.id}:${Math.random()
        .toString(36)
        .slice(2)}`;
      const channel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${user.id}`,
          },
          (payload) => {
            setProfile((prev) => (prev ? { ...prev, ...payload.new } : null));
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user?.id]);

  const fetchProfile = async () => {
    if (!user?.id) return;

    try {
      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("avatar_url, full_name, username")
        .eq("id", user.id)
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          // Profile doesn't exist, create one
          await createProfile();
        } else if (!isAbortError(error)) {
          console.error("Error fetching profile:", error.message || error);
          console.error("Error details:", {
            code: error.code,
            details: error.details,
            hint: error.hint,
          });
        }
        return;
      }

      setProfile(profileData);
    } catch (error) {
      if (!isAbortError(error)) {
        console.error("Profile fetch error:", error);
      }
    }
  };

  const createProfile = async () => {
    if (!user?.id) return;

    try {
      const { data: newProfile, error } = await supabase
        .from("profiles")
        .insert({
          id: user.id,
          email: user.email,
          full_name:
            user.user_metadata?.full_name || user.user_metadata?.name || null,
          username:
            user.user_metadata?.preferred_username ||
            user.email?.split("@")[0] ||
            `user_${user.id.slice(0, 8)}`,
          avatar_url: user.user_metadata?.avatar_url || null,
        })
        .select("avatar_url, full_name, username")
        .single();

      if (error) {
        console.error("Error creating profile:", error);
        return;
      }

      setProfile(newProfile);
    } catch (error) {
      console.error("Profile creation error:", error);
    }
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Error signing out:", error);
    }
    window.location.href = "/";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={styles.avatar} aria-label="Account">
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={
                profile?.avatar_url ||
                user?.user_metadata?.avatar_url ||
                "/placeholder-user.jpg"
              }
              alt="User"
            />
            <AvatarFallback className="bg-[#252630] text-sm font-semibold text-[#f5f5f7]">
              {profile?.full_name?.charAt(0) ||
                profile?.username?.charAt(0) ||
                user?.user_metadata?.name?.charAt(0) ||
                "U"}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className={`${styles.account} ${highAnuphan.variable}`} align="end" sideOffset={10} forceMount>
        <DropdownMenuLabel className={styles.who}>
          <p>
            {profile?.full_name ||
              profile?.username ||
              user?.user_metadata?.name ||
              "User"}
          </p>
          <p>{user?.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/profile">
              <User />
              <span>Profile</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/me">
              <LayoutDashboard />
              <span>Dashboard</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/whiteboard">
              <PenTool />
              <span>Whiteboards</span>
            </Link>
          </DropdownMenuItem>

          {isAdmin && (
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <Shield />
                <span>Admin Dashboard</span>
              </Link>
            </DropdownMenuItem>
          )}
          {isPSTeam && (
            <DropdownMenuItem asChild>
              <Link href="/ps/projects">
                <Leaf />
                <Wordmark />
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href="/contact">
              <MessageCircle />
              <span>Talk to Us</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings />
              <span>Settings</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={loginPath(pathname, { switch: "1" })} prefetch={false}>
            <Users />
            <span>Switch account</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleSignOut}>
          <LogOut />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
