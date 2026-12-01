import { useContext } from "react";
import { AuthContext } from "@/domains/auth/shared/hooks/authContext";

export type {
  AuthContextType,
  Profile,
  ProfileUpdate,
  UserProfile,
} from "@/domains/auth/shared/hooks/authContext";

/** Read the active authentication context provided by `<AuthProvider />`. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
