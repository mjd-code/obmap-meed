import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/global/api/supabaseClient";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import type { ProfileUpdate } from "@/domains/auth/shared/hooks/authContext";

export async function updateUserProfileRecord(
  user: User | null,
  updates: ProfileUpdate,
  refreshProfile: () => Promise<void>,
): Promise<{ error: Error | null }> {
  if (!user) {
    return { error: new Error("Not authenticated") };
  }

  const { error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("user_id", user.id);

  if (error && isMissingColumnOrSchemaError(error)) {
    const coreUpdates = { ...updates };
    delete coreUpdates.affiliation;
    delete coreUpdates.orcid_id;
    delete coreUpdates.headline;
    if (Object.keys(coreUpdates).length === 0) {
      await refreshProfile();
      return { error: null };
    }
    const { error: fallbackError } = await supabase
      .from("profiles")
      .update(coreUpdates)
      .eq("user_id", user.id);
    if (!fallbackError) {
      await refreshProfile();
    }
    return { error: fallbackError as Error | null };
  }

  if (!error) {
    await refreshProfile();
  }

  return { error: error as Error | null };
}

export async function uploadUserAvatarFile(
  user: User | null,
  file: File,
  updateProfile: (updates: ProfileUpdate) => Promise<{ error: Error | null }>,
): Promise<{ url: string | null; error: Error | null }> {
  if (!user) {
    return { url: null, error: new Error("Not authenticated") };
  }

  const fileExt = file.name.split(".").pop();
  const fileName = `${user.id}/avatar.${fileExt}`;

  await supabase.storage.from("avatars").remove([fileName]);

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(fileName, file, { upsert: true });

  if (uploadError) {
    return { url: null, error: uploadError as Error };
  }

  // The avatars bucket is private, so use a long-lived signed link (1 year)
  const { data: signedData, error: signedError } = await supabase.storage
    .from("avatars")
    .createSignedUrl(fileName, 60 * 60 * 24 * 365);

  if (signedError || !signedData) {
    return {
      url: null,
      error: (signedError ?? new Error("Could not create avatar link")) as Error,
    };
  }

  const avatarUrl = signedData.signedUrl;
  await updateProfile({ avatar_url: avatarUrl });

  return { url: avatarUrl, error: null };
}

export async function deleteUserAccountRecords(
  user: User | null,
  signOut: () => Promise<void>,
): Promise<{ error: Error | null }> {
  if (!user) {
    return { error: new Error("Not authenticated") };
  }

  const { data: files } = await supabase.storage
    .from("avatars")
    .list(user.id);

  if (files && files.length > 0) {
    const filesToDelete = files.map((f) => `${user.id}/${f.name}`);
    await supabase.storage.from("avatars").remove(filesToDelete);
  }

  const { error: vaultsError } = await supabase
    .from("user_vaults")
    .delete()
    .eq("user_id", user.id);

  if (vaultsError) {
    return { error: vaultsError as Error };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .delete()
    .eq("user_id", user.id);

  if (profileError) {
    return { error: profileError as Error };
  }

  await signOut();

  toast.success("Akun berhasil dihapus");
  return { error: null };
}
