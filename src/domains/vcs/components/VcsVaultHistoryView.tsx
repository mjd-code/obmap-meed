import { useState } from "react";
import {
  Check,
  Download,
  GitCompare,
  GitPullRequest,
  Loader2,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
} from "lucide-react";
import { ShareDrawerUpstreamSyncCard } from "@/domains/collaboration/components/ShareDrawerUpstreamSyncCard";
import { BranchSelector } from "@/domains/vcs/components/VcsBranchSelector";
import { VcsCreateBranchModal } from "@/domains/vcs/components/VcsCreateBranchModal";
import { VcsCreateMergeRequestModal } from "@/domains/vcs/components/VcsCreateMergeRequestModal";
import { VcsProposalDiffDialog } from "@/domains/vcs/components/VcsProposalDiffDialog";
import { useVcsSidebarController } from "@/domains/vcs/shared/hooks/useVcsSidebarController";
import { ConfirmDestructiveDialog } from "@/global/ui/ConfirmDestructiveDialog";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { ScrollArea } from "@/global/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/global/ui/tabs";

/**
 * Vault-wide Checkpoints, Change Proposals (KMR), Branches, and Fork Upstream Sync
 * (`Vault & Proposals` scope inside Version History sidebar).
 * Clean human-readable labels with zero raw Git hash jargon.
 */
export function VcsVaultHistoryView() {
  const c = useVcsSidebarController();
  const [pendingRevertCommitId, setPendingRevertCommitId] = useState<string | null>(null);
  const [pendingRestoreSnapId, setPendingRestoreSnapId] = useState<string | null>(null);

  if (!c.effectiveVaultId) {
    return (
      <div className="p-4 text-xs text-muted-foreground text-center">
        Open a vault first to view Vault Snapshots, Proposals &amp; Branches.
      </div>
    );
  }

  const vaultId = c.effectiveVaultId;
  const actorId = c.user?.id ?? "local-owner";

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="p-2 border-b border-sidebar-border bg-sidebar-accent/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <BranchSelector onCreateBranchClick={() => c.setIsBranchModalOpen(true)} />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => c.setIsBranchModalOpen(true)}
          className="h-7 text-xs px-2 shrink-0 gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          Branch
        </Button>
      </div>

      <Tabs
        value={c.activeTab}
        onValueChange={(v) => c.setActiveTab(v as "history" | "merges" | "branches")}
        className="flex-1 flex flex-col min-h-0"
      >
        <div className="px-2 pt-1.5 border-b border-sidebar-border shrink-0">
          <TabsList className="grid grid-cols-3 h-7 w-full p-0.5 bg-sidebar-accent/40">
            <TabsTrigger value="history" data-testid="vcs-tab-timeline" className="sidra-text-xs px-1 py-0.5">
              Checkpoints
            </TabsTrigger>
            <TabsTrigger value="merges" data-testid="vcs-tab-proposals" className="sidra-text-xs px-1 py-0.5 gap-1">
              Proposals
              {c.openProposalCount > 0 && (
                <Badge variant="warning" className="h-4 px-1 sidra-text-2xs">
                  {c.openProposalCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="branches" data-testid="vcs-tab-branches" className="sidra-text-xs px-1 py-0.5">
              Branches
            </TabsTrigger>
          </TabsList>
        </div>

        {/* TAB 1: VAULT CHECKPOINTS & HISTORY */}
        <TabsContent value="history" className="flex-1 min-h-0 m-0 flex flex-col">
          <div className="p-2 border-b border-sidebar-border flex items-center justify-between gap-2 shrink-0">
            <span className="sidra-text-2xs text-muted-foreground truncate">
              {c.snapshots.length} checkpoint(s) · {c.commits.length} cloud sync(s)
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={c.handleExportAuditTrail}
              className="h-6 sidra-text-2xs px-1.5 gap-1 text-muted-foreground hover:text-foreground shrink-0"
              title="Export Audit JSON"
            >
              <Download className="w-3 h-3" /> Export
            </Button>
          </div>
          <ScrollArea className="flex-1 p-2.5">
            <div className="space-y-2.5">
              <ShareDrawerUpstreamSyncCard
                vaultId={vaultId}
                authorHandle={c.ownerHandle}
                createSnapshot={c.createSnapshot}
              />

              {c.isLoading ? (
                <div className="flex items-center justify-center h-20 text-xs text-muted-foreground gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" /> Loading checkpoints...
                </div>
              ) : c.snapshots.length === 0 && c.commits.length === 0 ? (
                <div className="text-center py-6 text-xs text-muted-foreground">
                  No vault checkpoints recorded on <span className="font-mono">{c.activeBranchName}</span> yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {c.snapshots.map((s) => (
                    <div
                      key={s.id}
                      data-snapshot-id={s.id}
                      className="p-2.5 rounded-lg border border-sidebar-border bg-sidebar/50 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-medium text-foreground truncate">{s.label}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-1.5 sidra-text-2xs gap-1 shrink-0"
                          onClick={() => setPendingRestoreSnapId(s.id)}
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
                        </Button>
                      </div>
                      <p className="sidra-text-2xs text-muted-foreground truncate">
                        {s.timestamp} · {s.author} · {s.changedNodesCount} notes
                      </p>
                    </div>
                  ))}
                  {c.commits.map((cm) => (
                    <div
                      key={cm.id}
                      className="p-2.5 rounded-lg border border-sidebar-border bg-sidebar/50 text-xs space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-medium text-foreground break-words line-clamp-2">
                          {cm.message}
                        </span>
                        {cm.authorType === "ai_agent" && (
                          <Badge className="sidra-text-2xs px-1 gap-0.5 bg-violet-500/15 text-violet-400 shrink-0">
                            <Sparkles className="w-2.5 h-2.5" /> AI
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center justify-between sidra-text-2xs text-muted-foreground pt-1 border-t border-sidebar-border/40">
                        <span className="truncate">
                          {cm.authorLabel || cm.author?.displayName || "Author"}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span>{new Date(cm.createdAt).toLocaleDateString()}</span>
                          {c.canManage && !cm.isRevert && (
                            <button
                              type="button"
                              onClick={() => setPendingRevertCommitId(cm.id)}
                              className="text-warning hover:text-foreground p-1 rounded transition-colors"
                              aria-label={`Restore version ${cm.message}`}
                              title="Restore this version"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* TAB 2: PROPOSALS (LIVE KMR QUEUE) */}
        <TabsContent value="merges" className="flex-1 min-h-0 m-0 flex flex-col p-2.5 space-y-2">
          <Button size="sm" onClick={() => c.setIsMergeModalOpen(true)} className="w-full h-7 text-xs gap-1.5 shrink-0">
            <GitPullRequest className="w-3.5 h-3.5" /> New Change Proposal
          </Button>
          <ScrollArea className="flex-1">
            {c.mergeRequests.length === 0 ? (
              <div className="text-xs text-muted-foreground text-center p-4 border border-dashed border-sidebar-border rounded-md">
                No Change Proposals pending for <span className="font-mono">{c.vaultName}</span>.
              </div>
            ) : (
              <div className="space-y-2">
                {c.mergeRequests.map((mr) => (
                  <div
                    key={mr.id}
                    data-testid={`vcs-proposal-${mr.id}`}
                    className="p-2.5 rounded-md border border-sidebar-border bg-sidebar/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{mr.title}</p>
                        <p className="sidra-text-2xs text-muted-foreground truncate">
                          {mr.authorHandle} · {mr.sourceBranch}
                        </p>
                      </div>
                      <Badge variant={mr.status === "merged" ? "success" : "warning"} className="sidra-text-2xs uppercase shrink-0">
                        {mr.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid={`vcs-review-proposal-${mr.id}`}
                        onClick={() => c.openProposalReview(mr)}
                        className="h-6 px-2 sidra-text-2xs gap-1 flex-1"
                      >
                        <GitCompare className="w-3 h-3" /> Review Diff
                      </Button>
                      {mr.status === "open" && (
                        <Button
                          type="button"
                          size="sm"
                          data-testid={`vcs-merge-proposal-${mr.id}`}
                          onClick={() => void c.handleApproveProposal(mr.id)}
                          className="h-6 px-2 sidra-text-2xs gap-1 flex-1"
                        >
                          <Check className="w-3 h-3" /> Approve &amp; Merge
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        {/* TAB 3: BRANCHES */}
        <TabsContent value="branches" className="flex-1 min-h-0 m-0">
          <ScrollArea className="h-full p-2.5">
            <div className="space-y-1.5">
              {c.branches.map((b) => (
                <div
                  key={b.id}
                  className={`p-2 rounded-md border text-xs flex items-center justify-between ${
                    b.id === c.activeBranchId
                      ? "border-primary/40 bg-primary/5"
                      : "border-sidebar-border/60 bg-sidebar/50 hover:bg-sidebar-accent/30"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-medium truncate">{b.name}</span>
                      {b.isDefault && <Badge variant="secondary" className="sidra-text-2xs px-1 h-4">default</Badge>}
                      {b.isProtected && <Shield className="w-3 h-3 text-warning shrink-0" />}
                    </div>
                    <div className="sidra-text-2xs text-muted-foreground">
                      {new Date(b.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  {b.id !== c.activeBranchId && (
                    <Button variant="ghost" size="sm" onClick={() => c.handleSwitchBranch(b.id, b.name)} className="h-6 sidra-text-2xs px-1.5">
                      Switch
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>

      <VcsCreateBranchModal open={c.isBranchModalOpen} onOpenChange={c.setIsBranchModalOpen} vaultId={vaultId} userId={actorId} canManageProtection={c.canManage} />
      <VcsCreateMergeRequestModal open={c.isMergeModalOpen} onOpenChange={c.setIsMergeModalOpen} vaultId={vaultId} userId={actorId} />
      <VcsProposalDiffDialog
        reviewing={c.reviewingProposal}
        onClose={() => c.setReviewingProposal(null)}
        onApprove={(id) => void c.handleApproveProposal(id)}
      />

      <ConfirmDestructiveDialog
        open={Boolean(pendingRevertCommitId || pendingRestoreSnapId)}
        onOpenChange={(next) => {
          if (!next) {
            setPendingRevertCommitId(null);
            setPendingRestoreSnapId(null);
          }
        }}
        variant="warning"
        title="Confirm Safe Restore?"
        description="Sidra will automatically create a safety checkpoint of your current vault before restoring this version."
        confirmLabel="Backup & Restore"
        cancelLabel="Cancel"
        onConfirm={async () => {
          if (pendingRevertCommitId) {
            await c.handleRevertCommit(pendingRevertCommitId);
            setPendingRevertCommitId(null);
          } else if (pendingRestoreSnapId) {
            await c.handleSafeRestoreSnapshot(pendingRestoreSnapId);
            setPendingRestoreSnapId(null);
          }
        }}
      />
    </div>
  );
}
