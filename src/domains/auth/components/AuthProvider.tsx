import { useEffect, useRef, useState, type ReactNode } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/global/api/supabaseClient";
import { toast } from "sonner";
import { resolveDomainPort } from "@/global/utils/domainPorts";
import {
  AuthContext,
  type Profile,
  type ProfileUpdate,
} from "@/domains/auth/shared/hooks/authContext";
import {
  deleteUserAccountRecords,
  updateUserProfileRecord,
  uploadUserAvatarFile,
} from "@/domains/auth/shared/utils/authAccountHelpers";
import {
  MAX_LOGIN_ATTEMPTS,
  checkRateLimit,
  getRateLimitState,
  recordLoginAttempt,
} from "@/domains/auth/shared/utils/authRateLimit";

/** Authentication context provider managing Supabase session, profile, and vault cleanup. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const userRef = useRef<User | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const profileUserIdRef = useRef<string | null>(null);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching profile:", error);
      return null;
    }
    return (data as unknown as Profile) ?? null;
  };

  const refreshProfile = async () => {
    if (user) {
      const profileData = await fetchProfile(user.id);
      profileUserIdRef.current = user.id;
      setProfile(profileData);
    }
  };

  useEffect(() => {
    let active = true;

    const applyAuthSession = (event: string | null, nextSession: Session | null) => {
      if (!active) return;
      const nextUser = nextSession?.user ?? null;

      if (!nextUser) {
        if (sessionRef.current !== null) {
          sessionRef.current = null;
          setSession(null);
        }
        if (userRef.current !== null) {
          userRef.current = null;
          setUser(null);
        }
        if (profileUserIdRef.current !== null) {
          profileUserIdRef.current = null;
          setProfile(null);
        }
        setLoading(false);
        return;
      }

      if (nextSession!.access_token !== sessionRef.current?.access_token) {
        sessionRef.current = nextSession;
        setSession(nextSession);
      }

      if (
        nextUser.id !== userRef.current?.id ||
        nextUser.updated_at !== userRef.current?.updated_at
      ) {
        userRef.current = nextUser;
        setUser(nextUser);
      }

      const needsProfileFetch =
        profileUserIdRef.current !== nextUser.id || event === "USER_UPDATED";

      if (needsProfileFetch) {
        profileUserIdRef.current = nextUser.id;
        setTimeout(() => {
          void fetchProfile(nextUser.id)
            .then((nextProfile) => {
              if (active) setProfile(nextProfile);
            })
            .finally(() => {
              if (active) setLoading(false);
            });
        }, 0);
      } else {
        setLoading(false);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      applyAuthSession(event, nextSession);
    });

    supabase.auth
      .getSession()
      .then(({ data: { session: existingSession } }) => {
        applyAuthSession("INITIAL_SESSION", existingSession);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (
    email: string,
    password: string,
    displayName?: string,
    username?: string
  ) => {
    const redirectUrl = `${window.location.origin}/`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: displayName || email.split("@")[0],
          username: username ? username.trim().toLowerCase() : undefined,
        },
      },
    });

    return { error: error as Error | null };
  };

  const signIn = async (email: string, password: string) => {
    const rateCheck = checkRateLimit();
    if (!rateCheck.allowed) {
      return {
        error: new Error(
          `Too many login attempts. Please try again in ${rateCheck.remainingTime} minutes.`
        ),
      };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    recordLoginAttempt(!error);

    if (error) {
      const state = getRateLimitState();
      const remaining = MAX_LOGIN_ATTEMPTS - state.attempts;
      if (remaining > 0 && remaining < MAX_LOGIN_ATTEMPTS) {
        return {
          error: new Error(
            `${error.message} (${remaining} attempts remaining)`
          ),
        };
      }
    }

    return { error: error as Error | null };
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });

    return { error: error as Error | null };
  };

  const signOut = async () => {
    try {
      const port = await resolveDomainPort("vaultSync");
      await port?.clearLocalData();
      console.log("Local vault data cleared on logout");
    } catch (error) {
      console.error("Failed to clear local vault data:", error);
    }

    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);

    localStorage.removeItem("auth_rate_limit");
    localStorage.removeItem("graphConfig");
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?mode=update-password`,
    });

    return { error: error as Error | null };
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    return { error: error as Error | null };
  };

  const updateProfile = (updates: ProfileUpdate) =>
    updateUserProfileRecord(user, updates, refreshProfile);

  const uploadAvatar = (file: File) =>
    uploadUserAvatarFile(user, file, updateProfile);

  const deleteAccount = () => deleteUserAccountRecords(user, signOut);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        resetPassword,
        updatePassword,
        updateProfile,
        uploadAvatar,
        deleteAccount,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
