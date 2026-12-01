import { PublicReaderService } from "@/domains/community/shared/api/PublicReaderService";
import { ProfileService } from "@/domains/settings/shared/api/ProfileService";
import { supabase } from "@/global/api/supabaseClient";

/**
 * Mengambil username pemilik vault untuk membentuk tautan publik kanonikal yang valid:
 * /:username/:vaultSlug/:noteSlug
 */
export async function getPublicNoteUrl(
  vaultId: string,
  noteSlug: string,
  versionNumber?: number | null,
): Promise<string> {
  const versionSuffix =
    typeof versionNumber === "number" && Number.isFinite(versionNumber) && versionNumber >= 1
      ? `?v=${Math.floor(versionNumber)}`
      : "";
  try {
    // 1. Ambil vault dan nama pemilik (user_vaults tidak memiliki kolom slug fisik di DB)
    const { data: vault } = await supabase
      .from("user_vaults")
      .select("user_id, name")
      .eq("id", vaultId)
      .maybeSingle();

    if (!vault) {
      return `/${vaultId}/${PublicReaderService.slugify(noteSlug)}${versionSuffix}`;
    }

    // 2. Ambil username pemilik vault melalui RPC anon-safe
    const profile = await ProfileService.getPublicProfileByHandle(vault.user_id);

    const username = profile?.username;
    // Slug vault diturunkan secara kanonikal dari nama vault
    const vaultSlug = PublicReaderService.slugify(vault.name);
    const cleanNoteSlug = PublicReaderService.slugify(noteSlug);

    if (username) {
      return PublicReaderService.buildPublicUrl(username, vaultSlug, cleanNoteSlug, versionNumber);
    }

    // Fallback: jika profil belum menentukan username, tetap arahkan via UUID resolver
    return `/${vaultId}/${cleanNoteSlug}${versionSuffix}`;
  } catch (err) {
    console.error("[publicUrlHelper] Gagal membuat URL publik:", err);
    return `/${vaultId}/${PublicReaderService.slugify(noteSlug)}${versionSuffix}`;
  }
}
