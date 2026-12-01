import { DiffViewer } from "@/domains/collaboration/components/CollabDiffViewer";
import type { ProposalReviewState } from "@/domains/vcs/shared/hooks/useVcsSidebarController";
import { Button } from "@/global/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/global/ui/dialog";

interface VcsProposalDiffDialogProps {
  reviewing: ProposalReviewState | null;
  onClose: () => void;
  onApprove: (proposalId: string) => void;
}

export function VcsProposalDiffDialog({
  reviewing,
  onClose,
  onApprove,
}: VcsProposalDiffDialogProps) {
  return (
    <Dialog open={Boolean(reviewing)} onOpenChange={(next) => !next && onClose()}>
      <DialogContent data-testid="proposal-diff-modal" className="w-[95vw] sm:max-w-3xl bg-background">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold">{reviewing?.proposal.title}</DialogTitle>
          <DialogDescription className="sidra-text-xs">
            {reviewing?.proposal.authorHandle} · {reviewing?.proposal.sourceBranch} →{" "}
            {reviewing?.proposal.targetVault}
          </DialogDescription>
        </DialogHeader>
        {reviewing && (
          <DiffViewer
            originalContent={reviewing.originalContent}
            modifiedContent={reviewing.modifiedContent}
            yamlChanges={reviewing.yamlChanges}
            originalLabel="Current Main"
            modifiedLabel={reviewing.proposal.sourceBranch}
          />
        )}
        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {reviewing?.proposal.status === "open" && (
            <Button
              type="button"
              size="sm"
              data-testid="modal-approve-proposal-btn"
              onClick={() => onApprove(reviewing.proposal.id)}
            >
              Approve &amp; Merge
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
