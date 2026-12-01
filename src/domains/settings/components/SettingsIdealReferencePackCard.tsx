import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Layers, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { IdealWorkingVaultsService } from "@/domains/vault/shared/api/IdealWorkingVaultsService";
import { IDEAL_WORKING_VAULT_META } from "@/domains/vault/shared/utils/idealWorkingVaultsMeta";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";

interface SettingsIdealReferencePackCardProps {
  existingVaultNames?: readonly string[];
  onProvisioned?: () => Promise<void> | void;
  compact?: boolean;
  defaultCollapsed?: boolean;
}

/**
 * Kartu provisioning 1-klik untuk memasang & mempublikasikan 5 Ideal Working Vaults
 * (Freeform Guide, Atlas, Studio, Academy Skill Tree, Template Fishbone) ke akun pengguna.
 */
export function SettingsIdealReferencePackCard({
  existingVaultNames = [],
  onProvisioned,
  compact = false,
  defaultCollapsed = false,
}: SettingsIdealReferencePackCardProps) {
  const { user, profile } = useAuth();
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [progressLabel, setProgressLabel] = useState("");
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [toggledManually, setToggledManually] = useState(false);

  useEffect(() => {
    if (!toggledManually) setCollapsed(defaultCollapsed);
  }, [defaultCollapsed, toggledManually]);

  const installedCount = IdealWorkingVaultsService.countInstalledBlueprints(existingVaultNames);
  const totalCount = IDEAL_WORKING_VAULT_META.length;
  const allInstalled = installedCount >= totalCount;

  const handleProvision = async () => {
    if (!user) {
      toast.error("Silakan login terlebih dahulu untuk memasang 5 Ideal Working Vaults.");
      return;
    }

    setIsProvisioning(true);
    setProgressLabel("Menyiapkan blueprint...");
    try {
      const ownerHandle =
        profile?.username || user.email?.split("@")[0] || "sidra.owner";
      const result = await IdealWorkingVaultsService.provisionOfficialReferencePack({
        ownerHandle,
        onProgress: (label, idx, total) => {
          setProgressLabel(`${idx}/${total}: ${label}`);
        },
      });

      if (result.errors.length > 0 && result.createdCount + result.updatedCount === 0) {
        toast.error(`Gagal memasang reference pack: ${result.errors[0]}`);
      } else if (result.errors.length > 0) {
        toast.warning(
          `${result.createdCount + result.updatedCount}/${result.total} vault terpasang (${result.errors.length} peringatan).`,
        );
      } else {
        toast.success(
          `5 Ideal Working Vaults siap (${result.createdCount} baru, ${result.updatedCount} diperbarui) & dipublikasikan ke Explore/Profil.`,
        );
      }
      await onProvisioned?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memasang Ideal Working Vaults.");
    } finally {
      setIsProvisioning(false);
      setProgressLabel("");
    }
  };

  return (
    <div
      data-testid="ideal-reference-pack-card"
      className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <h3 className="text-xs sm:text-sm font-semibold text-foreground">
              Official Reference Pack — 5 Ideal Working Vaults
            </h3>
            <Badge variant={allInstalled ? "success" : "info"} className="sidra-text-2xs">
              {allInstalled && <CheckCircle2 className="h-3 w-3 mr-1" />}
              {installedCount}/{totalCount} Terpasang
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Jelajahi 5 Vault Referensi Sidra (Freeform, Atlas, Studio, Study Skill Tree, Template Fishbone) siap pakai.
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="toggle-reference-pack-btn"
            aria-expanded={!collapsed}
            onClick={() => {
              setToggledManually(true);
              setCollapsed((prev) => !prev);
            }}
            className="h-8 px-2.5 text-xs gap-1"
          >
            {collapsed ? (
              <>Show Packs <ChevronDown className="h-3.5 w-3.5" /></>
            ) : (
              <>Collapse <ChevronUp className="h-3.5 w-3.5" /></>
            )}
          </Button>
          {!collapsed && (
            <Button
              type="button"
              size="sm"
              data-testid="provision-ideal-vaults-btn"
              disabled={isProvisioning || !user}
              onClick={() => void handleProvision()}
              className="h-8 px-3 text-xs gap-1.5 shrink-0"
            >
              <Layers className="h-3.5 w-3.5" />
              {isProvisioning
                ? progressLabel || "Memasang..."
                : allInstalled
                  ? "Sinkronkan Ulang 5 Reference Vaults"
                  : "Pasang & Publikasikan 5 Ideal Vaults"}
            </Button>
          )}
        </div>
      </div>

      {!collapsed && !compact && (
        <div className="flex flex-wrap gap-1.5">
          {IDEAL_WORKING_VAULT_META.map((bp) => (
            <Badge key={bp.key} variant="outline" className="sidra-text-2xs font-mono">
              {bp.primaryMode} · {bp.defaultSolver} · {bp.name.split("—")[0].trim()}
            </Badge>
          ))}
        </div>
      )}

      {!collapsed && !user && (
        <p className="sidra-text-2xs text-warning">
          Masuk dengan akun Sidra Anda untuk menyimpan & mempublikasikan 5 reference vaults ini ke Cloud dan Explore.
        </p>
      )}
    </div>
  );
}
