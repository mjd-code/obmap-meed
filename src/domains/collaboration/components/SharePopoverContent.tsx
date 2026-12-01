import { Globe, Users } from "lucide-react";
import { cn } from "@/global/utils";
import { PublicPreviewModal } from "@/domains/collaboration/components/PublicPreviewModal";
import { PublishSafetyGateModal } from "@/domains/collaboration/components/PublishSafetyGateModal";
import { ShareDrawerConfirmDialog } from "@/domains/collaboration/components/ShareDrawerConfirmDialog";
import { SharePopoverPublishTab } from "@/domains/collaboration/components/SharePopoverPublishTab";
import { SharePopoverShareTab } from "@/domains/collaboration/components/SharePopoverShareTab";
import {
  useShareAccessVersionsController,
  type UseShareControllerOptions,
} from "@/domains/collaboration/shared/hooks/useShareAccessVersionsController";

export interface SharePopoverContentProps extends UseShareControllerOptions {
  showScopeToggle?: boolean;
  /** Optional externally-owned controller (used by ShareModal so PublicPreviewModal stays mounted). */
  controller?: ReturnType<typeof useShareAccessVersionsController>;
  /** Set false when parent renders PublicPreviewModal externally. */
  renderPreviewModal?: boolean;
}

/**
 * Shared 2-tab Notion-style Share & Publish body used by both
 * `<SharePopover />` (anchored in every editor) and `<ShareModal />` (global triggers).
 */
export function SharePopoverContent({
  showScopeToggle = true,
  controller,
  renderPreviewModal = true,
  ...options
}: SharePopoverContentProps) {
  const internalController = useShareAccessVersionsController(
    controller ? { mode: "popover", open: false } : options,
  );
  const c = controller ?? internalController;
  const activeTab = c.activeTab === "publish" ? "publish" : "share";
  const modalTitle =
    c.effectiveWorkScope === "folder" && c.targetNode ? c.targetNode.name : c.vaultName;

  return (
    <>
      <div className="flex flex-col bg-popover text-popover-foreground">
        {/* Top Tab Header + Optional Scope Pill */}
        <div className="flex items-center justify-between gap-2 px-3 pt-2 border-b border-border/70">
          <div className="flex items-center gap-1" role="tablist" aria-label="Share options">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "share"}
              data-testid="share-tab-share"
              onClick={() => c.setActiveTab("share")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border-b-2 -mb-px transition-colors",
                activeTab === "share"
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Users className="h-3.5 w-3.5" />
              Share
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "publish"}
              data-testid="share-tab-publish"
              onClick={() => c.setActiveTab("publish")}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium border-b-2 -mb-px transition-colors",
                activeTab === "publish"
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Globe className="h-3.5 w-3.5" />
              Publish
              {c.policySummary.isPubliclyReadable && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              )}
            </button>
          </div>

          {showScopeToggle && c.targetNode && (
            <div className="inline-flex rounded-md border border-border/80 bg-muted/40 p-0.5 mb-1">
              <button
                type="button"
                data-drawer-scope="node"
                onClick={() => c.setScope("node")}
                className={cn(
                  "px-2 py-0.5 rounded sidra-text-2xs font-medium transition-colors",
                  c.scope === "node"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {c.targetNode.type === "folder" ? "Folder" : "Note"}
              </button>
              <button
                type="button"
                data-drawer-scope="vault"
                onClick={() => c.setScope("vault")}
                className={cn(
                  "px-2 py-0.5 rounded sidra-text-2xs font-medium transition-colors",
                  c.scope === "vault"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Vault
              </button>
            </div>
          )}
        </div>

        {/* Active Tab Body */}
        {activeTab === "share" ? (
          <SharePopoverShareTab c={c} />
        ) : (
          <SharePopoverPublishTab c={c} />
        )}
      </div>

      <PublishSafetyGateModal
        open={c.safetyGateOpen}
        onOpenChange={c.setSafetyGateOpen}
        plan={c.publishPlan}
        visibility={c.activeVisibility}
        publicFormat={c.activeLens}
        title={modalTitle}
        isPublishing={c.isPublishingSnapshot}
        onConfirmPublish={() => void c.handleConfirmTreePublish()}
      />

      <ShareDrawerConfirmDialog
        pendingConfirm={c.pendingConfirm}
        onCancel={() => c.setPendingConfirm(null)}
        onConfirm={c.executePendingConfirm}
      />

      {renderPreviewModal && (
        <PublicPreviewModal
          open={c.previewPublicOpen}
          onOpenChange={c.setPreviewPublicOpen}
          vaultName={c.vaultName}
          vaultSlug={c.vaultSlug}
          ownerHandle={c.resolvedOwnerHandle}
          ownerName={c.resolvedAuthorName}
          nodes={c.nodes}
          scope={c.previewTarget?.scope ?? c.effectiveWorkScope}
          initialNodeId={c.previewTarget ? c.previewTarget.nodeId : c.targetNode?.id ?? null}
          publicFormat={c.activeLens}
          license={c.publishing.license}
        />
      )}
    </>
  );
}
