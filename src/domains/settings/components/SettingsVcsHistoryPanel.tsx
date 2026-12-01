import { useEffect, useState } from "react";
import { Clock, Cloud, Download, ExternalLink, History, Layers, Shield, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/global/utils";
import { useNodeStore, useUIStore, useVaultStore } from "@/global/stores";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Switch } from "@/global/ui/switch";
import { SettingsSectionCard } from "@/domains/settings/components/SettingsSectionCard";
import { useAuth } from "@/domains/auth/shared/hooks/useAuth";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type { BackupScheduleFrequency } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useWorkspaceVcsStudioStore } from "@/domains/settings/shared/stores/useWorkspaceVcsStudioStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import {
  getNoteHistoryPolicy,
  saveNoteHistoryPolicy,
} from "@/domains/vcs/shared/api/VcsMicroRevisionService";
import type { NoteHistoryPolicy } from "@/domains/vcs/shared/utils/vcs.types";
import { useVcsStore } from "@/domains/vcs/shared/stores/useVcsStore";
import { sidebarDockRegistry } from "@/domains/workspace/shared/api/WorkspaceChromeRegistries";

const SCHEDULE_OPTIONS: readonly { id: BackupScheduleFrequency; label: string; desc: string }[] = [
  { id: "manual", label: "Manual", desc: "Save checkpoints only when explicitly requested." },
  { id: "hourly", label: "Hourly", desc: "Automatic local safety checkpoint every 60 minutes." },
  { id: "daily", label: "Daily", desc: "Recommended once-daily checkpoint cadence." },
  { id: "weekly", label: "Weekly", desc: "Lightweight weekly archive checkpoint." },
];

const RETENTION_OPTIONS = [10, 25, 50, 100] as const;
const GROUPING_WINDOW_OPTIONS = [5, 10, 15] as const;
const PAGE_RETENTION_DAY_OPTIONS = [6, 14, 30] as const;

/**
 * Version History & Sync Policy Center (`vault_versions`):
 * Page Auto-History & AI Attribution policy, auto-checkpoint schedule, retention,
 * branch protection, audit export, and dock-aware Version History sidebar launcher.
 */
export function SettingsVcsHistoryPanel() {
  const { user } = useAuth();
  const nodes = useNodeStore((s) => s.nodes);
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const configVaultId = useSidraConfigStore((s) => s.vaultId);
  const fullConfig = useSidraConfigStore((s) => s.config);
  const accessConfig = fullConfig.access;
  const patchAccess = useSidraConfigStore((s) => s.patchAccess);
  const snapshots = useWorkspaceVcsStudioStore((s) => s.snapshots);
  const mergeRequests = useWorkspaceVcsStudioStore((s) => s.mergeRequests);
  const branches = useVcsStore((s) => s.branches);
  const activeBranchName = useVcsStore((s) => s.activeBranchName);

  const effectiveVaultId = currentVaultId || configVaultId || "local-default";
  const retentionKey = `sidra-version-retention:${effectiveVaultId}`;
  const [maxSnapshots, setMaxSnapshots] = useState<number>(() => {
    if (typeof window === "undefined") return 25;
    const raw = Number(window.localStorage.getItem(retentionKey));
    return RETENTION_OPTIONS.includes(raw as (typeof RETENTION_OPTIONS)[number]) ? raw : 25;
  });
  const [historyPolicy, setHistoryPolicy] = useState<NoteHistoryPolicy>(() =>
    getNoteHistoryPolicy(effectiveVaultId),
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const raw = Number(window.localStorage.getItem(retentionKey));
      setMaxSnapshots(RETENTION_OPTIONS.includes(raw as (typeof RETENTION_OPTIONS)[number]) ? raw : 25);
    }
    setHistoryPolicy(getNoteHistoryPolicy(effectiveVaultId));
  }, [effectiveVaultId, retentionKey]);

  const patchHistoryPolicy = (patch: Partial<NoteHistoryPolicy>) => {
    const next = saveNoteHistoryPolicy(effectiveVaultId, patch);
    setHistoryPolicy(next);
    toast.success("Page auto-history policy updated.");
  };

  const updateRetention = (count: number) => {
    setMaxSnapshots(count);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(retentionKey, String(count));
      } catch {
        // Ignore restricted storage mode
      }
    }
    toast.success(`Checkpoint retention limit set to ${count} snapshots.`);
  };

  const handleOpenVersionsSidebar = () => {
    const side = sidebarDockRegistry.getSideForPanel("vcs", fullConfig);
    useUIStore.getState().openVersionHistory({ scope: "note", side });
  };

  const handleExportAuditJson = () => {
    const payload = {
      vaultId: effectiveVaultId,
      exportedAt: new Date().toISOString(),
      schedule: accessConfig.auto_backup_schedule,
      maxSnapshots,
      pageHistoryPolicy: historyPolicy,
      nodeCount: nodes.length,
      snapshotsCount: snapshots.length,
      openProposals: mergeRequests.filter((m) => m.status === "open").length,
      snapshots,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sidra-version-audit-${effectiveVaultId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Version policy & audit trail exported.");
  };

  const hasCloudVault = Boolean(
    getVaultManager().getVault(effectiveVaultId)?.cloudId ||
      (/^[0-9a-f-]{36}$/i.test(effectiveVaultId) && user),
  );

  return (
    <div className="space-y-6">
      <SettingsSectionCard
        id="page-history-policy"
        icon={History}
        title="Page Auto-History & Attribution Policy"
        description="Control Notion-style session grouping, local revision retention, and AI edit tracking for every note."
        badge={
          <Badge variant={hasCloudVault ? "success" : "outline"} className="sidra-text-2xs gap-1">
            <Cloud className="h-3 w-3" />
            {hasCloudVault ? "Cloud + Local" : "Local-First"}
          </Badge>
        }
        actions={
          <Button
            type="button"
            size="sm"
            data-testid="open-versions-sidebar"
            onClick={handleOpenVersionsSidebar}
            className="h-7 px-2.5 sidra-text-2xs gap-1"
          >
            Open Version History <ExternalLink className="h-3 w-3" />
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="sidra-text-2xs font-medium text-muted-foreground">
                Edit Session Grouping Window
              </p>
              <div className="flex flex-wrap gap-1.5">
                {GROUPING_WINDOW_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    data-history-grouping-mins={mins}
                    onClick={() => patchHistoryPolicy({ groupingWindowMin: mins })}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      historyPolicy.groupingWindowMin === mins
                        ? "border-primary bg-primary/12 text-primary"
                        : "border-border bg-background hover:bg-muted text-foreground",
                    )}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="sidra-text-2xs font-medium text-muted-foreground">
                Local Page History Retention
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PAGE_RETENTION_DAY_OPTIONS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    data-history-retention-days={days}
                    onClick={() => patchHistoryPolicy({ retentionDays: days })}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      historyPolicy.retentionDays === days
                        ? "border-primary bg-primary/12 text-primary"
                        : "border-border bg-background hover:bg-muted text-foreground",
                    )}
                  >
                    {days} days
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="rounded-lg border border-border/70 p-3 flex items-center justify-between gap-3 cursor-pointer">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                Track AI Agent Edits Separately
              </p>
              <p className="sidra-text-2xs text-muted-foreground">
                Always record AI-assisted edits as distinct attributed entries in Page History instead of merging with manual edits.
              </p>
            </div>
            <Switch
              data-testid="toggle-track-ai-separately"
              checked={historyPolicy.trackAiSeparately}
              onCheckedChange={(trackAiSeparately) => patchHistoryPolicy({ trackAiSeparately })}
            />
          </label>
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="backup-schedule"
        icon={Clock}
        title={<>Auto-Checkpoint Schedule (<code className="font-mono">access.auto_backup_schedule</code>)</>}
        description="Configure when Sidra captures automatic vault-wide safety checkpoints. Browse page history, visual diffs, and Change Proposals in the Version History sidebar."
        badge={<Badge variant="outline" className="sidra-text-2xs font-mono">{accessConfig.auto_backup_schedule}</Badge>}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {SCHEDULE_OPTIONS.map((opt) => {
            const active = accessConfig.auto_backup_schedule === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-backup-schedule={opt.id}
                onClick={() => patchAccess({ auto_backup_schedule: opt.id })}
                className={cn(
                  "text-left rounded-lg border p-3 transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-background hover:bg-muted/40",
                )}
              >
                <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                <p className="sidra-text-2xs text-muted-foreground mt-0.5">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="checkpoint-retention"
        icon={Layers}
        title="Vault Checkpoint Retention Policy"
        description="Maximum rolling vault safety checkpoints retained before pruning oldest entries."
        badge={<Badge variant="secondary" className="sidra-text-2xs font-mono">{maxSnapshots} max</Badge>}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {RETENTION_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              data-retention-count={count}
              onClick={() => updateRetention(count)}
              className={cn(
                "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                maxSnapshots === count
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:bg-muted/40 text-foreground",
              )}
            >
              Keep {count} checkpoints
            </button>
          ))}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="branch-protection-policy"
        icon={Shield}
        title="Branch Protection & Audit Export"
        description="Default branch protection rules, cloud sync health, and portable version audit exports."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-background/60 p-3 space-y-1.5">
            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-primary" /> Active Branch:{" "}
              <span className="font-mono text-primary">{activeBranchName}</span>
            </p>
            <p className="sidra-text-2xs text-muted-foreground">
              {branches.length} branch(es) tracked · Protected default branch requires Change Proposals (KMR) for multi-editor changes.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Cloud className="h-3.5 w-3.5 text-primary" />
                {hasCloudVault ? "Cloud Sync Active" : "Local-First Storage"}
              </p>
              <p className="sidra-text-2xs text-muted-foreground">
                {snapshots.length} checkpoint(s) · {mergeRequests.length} proposal(s)
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleExportAuditJson}
              className="h-7 px-2.5 sidra-text-2xs gap-1 shrink-0"
            >
              <Download className="h-3 w-3" /> Export Audit
            </Button>
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
