import { useCallback, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import {
  getSubSettingDefinition,
  resolveRouteToSettingsSelection,
  resolveSettingsSelection,
  type SettingsSubId,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { WorkspaceGlobalHeader } from "@/domains/workspace/components/WorkspaceGlobalHeader";
import { WorkspaceRightSidebar } from "@/domains/workspace/components/WorkspaceRightSidebar";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { useUIStore, useVaultStore } from "@/global/stores";

export default function SettingsPage() {
  const { category, section } = useParams<{ category?: string; section?: string }>();
  const navigate = useNavigate();
  const routeSelection = resolveRouteToSettingsSelection(category, section);

  const handleSectionChange = useCallback(
    (next: SettingsSubId | string) => {
      const resolved = resolveSettingsSelection(next);
      const def = getSubSettingDefinition(resolved.subSettingId);
      const targetUrl = `/settings/${def.categoryId}/${def.id}`;
      if (category !== def.categoryId || section !== def.id) {
        navigate(targetUrl);
      }
    },
    [category, section, navigate],
  );

  useEffect(() => {
    let mounted = true;
    const vm = getVaultManager();
    void vm
      .initialize()
      .then(() => {
        if (!mounted) return;
        const active = vm.getActiveVault();
        if (active) {
          useVaultStore.getState().setCurrentVaultId(active.id);
          const gc = vm.getGraphConfig(active.id) as {
            sidra_manifest_v4?: unknown;
            sidra_config_v3?: unknown;
          } | null | undefined;
          const embeddedManifest = gc?.sidra_manifest_v4 ?? gc?.sidra_config_v3;
          void unifiedConfigEngine.hydrateVault(
            active.id,
            active.name,
            active.directoryHandle,
            embeddedManifest,
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        useUIStore.getState().closeUnpinnedSidebars();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-background">
      <WorkspaceGlobalHeader />
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div
          className="flex-1 min-w-0 h-full"
          onClick={(e) => {
            if ((e.target as HTMLElement | null)?.closest?.('[data-sidebar-toggle="true"]')) {
              return;
            }
            useUIStore.getState().closeUnpinnedSidebars();
          }}
        >
          <SettingsHub
            mode="full_page"
            active={routeSelection.subSettingId}
            onSectionChange={handleSectionChange}
          />
        </div>
        <WorkspaceRightSidebar syncWorkspaceTab={false} />
      </div>
    </div>
  );
}
