import { useMemo } from "react";
import {
  computeCrossVaultTelemetry,
  type CrossVaultTelemetry,
  type VaultHealthSnapshot,
} from "@/domains/dashboard/shared/utils/dashboardTelemetry";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { useOfflineStore } from "@/domains/sync/shared/stores/useOfflineStore";

export interface DashboardTelemetryResult extends CrossVaultTelemetry {
  isOnline: boolean;
}

/**
 * Memoized cross-vault knowledge telemetry hook combining vault health,
 * open Knowledge Merge Requests (KMR), backups, and connectivity state.
 */
export function useDashboardTelemetry(
  snapshots: readonly VaultHealthSnapshot[],
  totalBackupCount: number,
): DashboardTelemetryResult {
  const mergeRequests = useWorkspaceVcsStudioStore((s) => s.mergeRequests);
  const isOnline = useOfflineStore((s) => s.isOnline);

  const openKmrCount = useMemo(
    () => mergeRequests.filter((kmr) => kmr.status === "open").length,
    [mergeRequests],
  );

  const telemetry = useMemo(
    () => computeCrossVaultTelemetry(snapshots, openKmrCount, totalBackupCount),
    [snapshots, openKmrCount, totalBackupCount],
  );

  return {
    ...telemetry,
    isOnline,
  };
}
