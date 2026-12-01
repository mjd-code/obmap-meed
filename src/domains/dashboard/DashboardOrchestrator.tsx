import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { PenTool, Plus, Settings2 } from "lucide-react";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { usePinnedVaultsStore } from "@/global/stores";
import { isReservedSlug, normalizePublicHandle } from "@/global/utils/reservedSlugs";
import { useDashboardVaultController } from "@/domains/dashboard/shared/hooks/useDashboardVaultController";
import { ProfileCreatorDashboardStrip } from "@/domains/dashboard/components/ProfileCreatorDashboardStrip";
import { DashboardVaultPortfolioPanel } from "@/domains/dashboard/components/DashboardVaultPortfolioPanel";
import { DashboardModalsHost } from "@/domains/dashboard/components/DashboardModalsHost";
import { WorkspaceGlobalHeader } from "@/domains/workspace/components/WorkspaceGlobalHeader";
import { Button } from "@/global/ui/button";

/**
 * `/profile` Route Orchestrator:
 * - Resolves authenticated users with a valid scholar handle directly to `/@:username`
 * - Renders the Local Owner Unified Profile & Vaults Hub when operating without a handle.
 */
export default function DashboardOrchestrator() {
  const { user, profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const rawHandle = profile?.username || user?.email?.split("@")[0] || "";
  const normalizedHandle = normalizePublicHandle(rawHandle);
  const canResolveCanonicalHandle = Boolean(
    normalizedHandle && !isReservedSlug(normalizedHandle),
  );

  const pinnedVaultIds = usePinnedVaultsStore((s) => s.pinnedVaultIds);
  const togglePinVault = usePinnedVaultsStore((s) => s.togglePinVault);

  const ctrl = useDashboardVaultController();

  if (canResolveCanonicalHandle) {
    return <Navigate to={`/@${normalizedHandle}${location.search}`} replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <WorkspaceGlobalHeader />
      <main
        aria-label="Profil & Dasbor Lokal Sidra"
        className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5"
      >
        <section className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              {profile?.display_name || "Profil & Dasbor Pengetahuan Lokal"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Kelola seluruh vault lokal, preset, dan tampilan pengetahuan sebelum mengatur handle publik `/@username`.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button type="button" size="sm" className="h-8 rounded-full gap-1.5 text-xs" onClick={() => ctrl.setCreatePresetId("core-atlas")}>
              <Plus className="h-3.5 w-3.5" /> Vault Baru
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-8 rounded-full gap-1.5 text-xs" onClick={() => void ctrl.handleOpenVaultInEditor(ctrl.activeVaultId ?? "")}>
              <PenTool className="h-3.5 w-3.5" /> Buka Editor
            </Button>
            <Button type="button" size="icon-sm" variant="outline" className="rounded-full" aria-label="Pengaturan Akun" onClick={() => navigate("/settings/personal/personal_profile")}>
              <Settings2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </section>

        <ProfileCreatorDashboardStrip
          telemetry={ctrl.telemetry}
          existingVaultNames={ctrl.portfolioVaults.map((v) => v.name)}
          onStartPreset={(id) => ctrl.setCreatePresetId(id)}
          onRefreshVaults={() => void ctrl.loadVaults()}
        />

        <DashboardVaultPortfolioPanel
          ctrl={ctrl}
          pinnedVaultIds={pinnedVaultIds}
          onTogglePin={togglePinVault}
        />
      </main>
      <DashboardModalsHost ctrl={ctrl} />
    </div>
  );
}
