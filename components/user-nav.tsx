"use client";

import { useState, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import Link from "next/link";
import { useAdmin, usePassionSeedTeam } from "@/hooks/use-auth";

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
        <Button variant="ghost" className="relative h-8 w-8 rounded-full">
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={
                profile?.avatar_url ||
                user?.user_metadata?.avatar_url ||
                "/placeholder-user.jpg"
              }
              alt="User"
            />
            <AvatarFallback>
              {profile?.full_name?.charAt(0) ||
                profile?.username?.charAt(0) ||
                user?.user_metadata?.name?.charAt(0) ||
                "U"}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">
              {profile?.full_name ||
                profile?.username ||
                user?.user_metadata?.name ||
                "User"}
            </p>
            <p className="text-xs leading-none text-muted-foreground">
              {user?.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href="/profile">
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/me">
              <LayoutDashboard className="mr-2 h-4 w-4" />
              <span>Dashboard</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/whiteboard">
              <PenTool className="mr-2 h-4 w-4" />
              <span>Whiteboards</span>
            </Link>
          </DropdownMenuItem>

          {isAdmin && (
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <Shield className="mr-2 h-4 w-4" />
                <span>Admin Dashboard</span>
              </Link>
            </DropdownMenuItem>
          )}
          {isPSTeam && (
            <DropdownMenuItem asChild>
              <Link href="/ps/projects">
                <Leaf className="mr-2 h-4 w-4" />
                <span>Passion Seed</span>
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href="/contact">
              <MessageCircle className="mr-2 h-4 w-4" />
              <span>Talk to Us</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut}>
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
