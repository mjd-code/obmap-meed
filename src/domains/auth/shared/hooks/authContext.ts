import { createContext } from "react";
import type { User, Session } from "@supabase/supabase-js";
import type { Json } from "@/global/api/supabaseTypes";
import type { AccountLifecycleStatus } from "@/types/collaboration";

export interface Profile {
  id: string;
  user_id: string;
  username: string | null;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  affiliation?: string | null;
  orcid_id?: string | null;
  headline?: string | null;
  is_public: boolean;
  account_status?: AccountLifecycleStatus;
  preferences: Json;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
}

export type UserProfile = Profile;

export type ProfileUpdate = {
  username?: string;
  display_name?: string;
  bio?: string;
  affiliation?: string | null;
  orcid_id?: string | null;
  headline?: string | null;
  is_public?: boolean;
  avatar_url?: string;
};

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (
    email: string,
    password: string,
    displayName?: string,
    username?: string
  ) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>;
  updateProfile: (updates: ProfileUpdate) => Promise<{ error: Error | null }>;
  uploadAvatar: (
    file: File
  ) => Promise<{ url: string | null; error: Error | null }>;
  deleteAccount: () => Promise<{ error: Error | null }>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
