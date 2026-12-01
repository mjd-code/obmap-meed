import { useEffect, useRef, useState } from "react";
import { supabase } from "@/global/api/supabaseClient";
import { isMissingColumnOrSchemaError } from "@/global/api/supabaseSchemaFallback";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useVaultStore } from "@/global/stores";
import {
  evaluateVaultPermissions,
  type ResourceRole,
} from "@/domains/auth/shared/api/policyEngine";
import type { VaultMemberRole, VaultVisibility } from "@/types/collaboration";

export interface VaultPermissions {
  role: ResourceRole;
  vaultVisibility: VaultVisibility;
  canEdit: boolean;
  canReview: boolean;
  canPublish: boolean;
  canComment: boolean;
  canManageMembers: boolean;
  canManageVisibility: boolean;
  isReadOnly: boolean;
  loading: boolean;
}

export function useVaultPermission(): VaultPermissions {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const [role, setRole] = useState<ResourceRole>("none");
  const [vaultVisibility, setVaultVisibility] = useState<VaultVisibility>("private");
  const [loading, setLoading] = useState(true);
  const evaluatedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const evalKey = `${userId ?? "anon"}:${currentVaultId ?? "none"}`;

    async function evaluatePermissions() {
      if (!userId) {
        evaluatedKeyRef.current = evalKey;
        if (isMounted) {
          setRole("none");
          setVaultVisibility("private");
          setLoading(false);
        }
        return;
      }

      if (evaluatedKeyRef.current === evalKey) {
        if (isMounted) setLoading(false);
        return;
      }

      setLoading(true);

      // 1. Cek apakah Superadmin global
      const { data: superadminRole } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "superadmin")
        .maybeSingle();

      if (superadminRole) {
        evaluatedKeyRef.current = evalKey;
        if (isMounted) {
          setRole("superadmin");
          setLoading(false);
        }
        return;
      }

      if (!currentVaultId) {
        evaluatedKeyRef.current = evalKey;
        if (isMounted) {
          setRole("none");
          setLoading(false);
        }
        return;
      }

      // 2. Cek metadata vault (owner + 4-state visibility, fallback ke graph_config bila kolom belum ada)
      let vaultRow: { user_id: string; visibility?: string | null; graph_config?: Record<string, unknown> | null } | null = null;
      const { data: metaRow, error: vaultMetaErr } = await supabase
        .from("user_vaults")
        .select("user_id, visibility")
        .eq("id", currentVaultId)
        .maybeSingle();

      if (!vaultMetaErr) {
        vaultRow = metaRow;
      } else if (isMissingColumnOrSchemaError(vaultMetaErr)) {
        const { data: coreRow } = await supabase
          .from("user_vaults")
          .select("user_id, graph_config")
          .eq("id", currentVaultId)
          .maybeSingle();
        if (coreRow) {
          vaultRow = {
            user_id: coreRow.user_id,
            graph_config: (coreRow.graph_config as Record<string, unknown> | null) ?? null,
          };
        }
      }

      const gc = vaultRow?.graph_config;
      const embeddedCfg = (gc?.sidra_manifest_v4 ?? gc?.sidra_config_v3) as
        | { publishing?: { visibility?: string } }
        | undefined;
      const gcPubVis = embeddedCfg?.publishing?.visibility;
      const resolvedVisibility =
        ((vaultRow?.visibility ?? gc?.visibility ?? gcPubVis) as VaultVisibility | undefined) ?? "private";

      // 3. Cek apakah pengguna adalah anggota kolaborator di vault_members
      const { data: memberRow } = await supabase
        .from("vault_members")
        .select("role")
        .eq("vault_id", currentVaultId)
        .eq("user_id", userId)
        .maybeSingle();

      if (memberRow) {
        evaluatedKeyRef.current = evalKey;
        if (isMounted) {
          setVaultVisibility(resolvedVisibility);
          setRole(memberRow.role as VaultMemberRole);
          setLoading(false);
        }
        return;
      }

      if (vaultRow) {
        evaluatedKeyRef.current = evalKey;
        if (isMounted) {
          setVaultVisibility(resolvedVisibility);
          setRole(vaultRow.user_id === userId ? "owner" : "none");
          setLoading(false);
        }
        return;
      }

      // 4. Jika vault tidak ditemukan di cloud dan user bukan siapa-siapa, STRICT NONE.
      evaluatedKeyRef.current = evalKey;
      if (isMounted) {
        setRole("none");
        setVaultVisibility("private");
        setLoading(false);
      }
    }

    void evaluatePermissions();

    return () => {
      isMounted = false;
    };
  }, [userId, currentVaultId]);

  const evaluated = evaluateVaultPermissions({
    role,
    accountStatus: profile?.account_status ?? "approved",
    visibility: vaultVisibility,
  });

  return {
    ...evaluated,
    vaultVisibility,
    loading,
  };
}
