import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/global/ui/dialog";
import { PublicPreviewModal } from "@/domains/collaboration/components/PublicPreviewModal";
import { SharePopoverContent } from "@/domains/collaboration/components/SharePopoverContent";
import { useShareAccessVersionsController } from "@/domains/collaboration/shared/hooks/useShareAccessVersionsController";

/**
 * Compact centered Share & Publish modal (`max-w-[420px]`) for global vault entry points
 * (Command Palette, Ctrl+Shift+S, StatusBar, Sidebar Quick Actions).
 * Replaces the old heavy `<Sheet>` side drawer (`ShareAccessVersionsDrawer`).
 */
export function ShareModal() {
  const c = useShareAccessVersionsController({ mode: "modal" });

  return (
    <>
      <Dialog open={c.open} onOpenChange={(next) => !next && c.closeDrawer()}>
        <DialogContent
          data-testid="share-modal"
          className="max-w-[420px] w-[calc(100vw-24px)] p-0 gap-0 rounded-xl border border-border/80 shadow-2xl overflow-hidden"
        >
          <DialogTitle className="sr-only">Share &amp; Publish</DialogTitle>
          <DialogDescription className="sr-only">
            Manage collaborator permissions, link sharing, and web publishing.
          </DialogDescription>
          <SharePopoverContent mode="modal" controller={c} renderPreviewModal={false} />
        </DialogContent>
      </Dialog>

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
    </>
  );
}
