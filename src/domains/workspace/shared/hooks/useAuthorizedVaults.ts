import { useEffect, useState } from "react";
import { supabase } from "@/global/api/supabaseClient";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";

export interface AuthorizedVaultSummary {
  id: string;
  name: string;
  location: "cloud" | "folder";
  nodeCount: number;
}

export function useAuthorizedVaults(
  userId?: string,
  enabled = true,
): AuthorizedVaultSummary[] {
  const [authorizedVaultIds, setAuthorizedVaultIds] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    async function loadAuthorized() {
      if (!userId) {
        setAuthorizedVaultIds(new Set());
        return;
      }
      const { data: superadmin } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "superadmin")
        .maybeSingle();
      if (!active) return;
      if (superadmin) {
        setAuthorizedVaultIds(null);
        return;
      }
      const [ownVaults, memberVaults] = await Promise.all([
        supabase.from("user_vaults").select("id").eq("user_id", userId),
        supabase.from("vault_members").select("vault_id").eq("user_id", userId),
      ]);
      const allowed = new Set<string>();
      (ownVaults.data || []).forEach((v) => allowed.add(v.id));
      (memberVaults.data || []).forEach((m) => allowed.add(m.vault_id));
      if (active) setAuthorizedVaultIds(allowed);
    }

    void loadAuthorized();
    return () => {
      active = false;
    };
  }, [userId, enabled]);

  if (!enabled) return [];
  return getVaultManager()
    .getAllVaults()
    .filter((item) => authorizedVaultIds === null || authorizedVaultIds.has(item.id))
    .map((item) => ({
      id: item.id,
      name: item.name,
      location: item.location,
      nodeCount: item.graphService.getGraphData().nodes.length,
    }));
}
