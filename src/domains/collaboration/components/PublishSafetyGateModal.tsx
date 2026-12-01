import { FileText, Folder, Globe, Image as ImageIcon, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/global/ui/dialog";
import { ScrollArea } from "@/global/ui/scroll-area";
import type { SubtreePublishPlan } from "@/domains/collaboration/shared/api/VaultPublishService";
import type {
  PresentationLens,
  PublishVisibility,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

export interface PublishSafetyGateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: SubtreePublishPlan | null;
  visibility: PublishVisibility;
  publicFormat: PresentationLens;
  title: string;
  isPublishing: boolean;
  onConfirmPublish: () => void;
}

export function PublishSafetyGateModal({
  open,
  onOpenChange,
  plan,
  visibility,
  publicFormat,
  title,
  isPublishing,
  onConfirmPublish,
}: PublishSafetyGateModalProps) {
  const canConfirm = Boolean(plan && plan.includedNodes.length > 0 && !isPublishing);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="publish-safety-gate-modal"
        className="w-[95vw] sm:max-w-xl bg-background border-border"
      >
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Publish Privacy &amp; Safety Gate
          </DialogTitle>
          <DialogDescription className="sidra-text-xs text-muted-foreground">
            Review the exact folders and notes included in{" "}
            <span className="font-mono text-foreground">{title || "Untitled Work"}</span> before publishing.
          </DialogDescription>
        </DialogHeader>

        {plan && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="sidra-text-2xs gap-1">
                <Folder className="h-3 w-3" /> {plan.folderCount} folders
              </Badge>
              <Badge variant="outline" className="sidra-text-2xs gap-1">
                <FileText className="h-3 w-3" /> {plan.fileCount} notes
              </Badge>
              <Badge variant="outline" className="sidra-text-2xs gap-1">
                <ImageIcon className="h-3 w-3" /> {plan.mediaCount} media refs
              </Badge>
              <Badge variant="secondary" className="sidra-text-2xs capitalize">
                Format: {publicFormat}
              </Badge>
              <Badge variant="secondary" className="sidra-text-2xs">
                {visibility}
              </Badge>
            </div>

            {plan.excludedPrivateNodes.length > 0 && (
              <div
                data-testid="safety-gate-excluded-list"
                className="rounded-lg border border-warning/40 bg-warning/10 p-3 space-y-1.5"
              >
                <p className="sidra-text-xs font-semibold text-warning flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  {plan.excludedPrivateNodes.length} private item(s) automatically excluded (stay local-only)
                </p>
                <ul className="space-y-0.5 max-h-24 overflow-y-auto pl-5 list-disc sidra-text-2xs text-muted-foreground">
                  {plan.excludedPrivateNodes.map((n) => (
                    <li key={`excl-${n.id}`} className="truncate">
                      <span className="font-mono text-foreground">{n.name}</span> ({n.type})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-1">
              <p className="sidra-text-2xs font-medium text-muted-foreground">
                Included Subtree ({plan.ancestorFolders.length + plan.includedNodes.length} items)
              </p>
              <ScrollArea
                data-testid="safety-gate-included-list"
                className="h-44 rounded-lg border border-border bg-muted/20 p-2.5"
              >
                {plan.includedNodes.length === 0 ? (
                  <p className="sidra-text-2xs text-muted-foreground text-center py-8">
                    No publishable items remain after private exclusions.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {plan.ancestorFolders.map((anc) => (
                      <div
                        key={`anc-${anc.id}`}
                        style={{ paddingLeft: `${Math.min(anc.depth ?? 0, 6) * 14}px` }}
                        className="flex items-center gap-1.5 sidra-text-2xs text-muted-foreground py-0.5"
                      >
                        <Folder className="h-3 w-3 shrink-0" />
                        <span className="truncate">{anc.name}</span>
                        <Badge variant="outline" className="sidra-text-2xs px-1 py-0 h-4 ml-auto">
                          structural
                        </Badge>
                      </div>
                    ))}
                    {plan.includedNodes.map((node) => (
                      <div
                        key={`inc-${node.id}`}
                        data-safety-gate-node={node.id}
                        style={{ paddingLeft: `${Math.min(node.depth ?? 0, 6) * 14}px` }}
                        className="flex items-center gap-1.5 sidra-text-2xs text-foreground py-0.5"
                      >
                        {node.type === "folder" ? (
                          <Folder className="h-3 w-3 text-primary shrink-0" />
                        ) : (
                          <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
                        )}
                        <span className="truncate font-medium">{node.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isPublishing}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            data-testid="safety-gate-confirm-publish"
            disabled={!canConfirm}
            onClick={onConfirmPublish}
            className="gap-1.5"
          >
            <Globe className="h-3.5 w-3.5" />
            {isPublishing ? "Publishing..." : "Confirm & Publish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
