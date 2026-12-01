import { useState, type ReactNode } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { SharePopoverContent } from "@/domains/collaboration/components/SharePopoverContent";

export interface SharePopoverProps {
  nodeId?: string | null;
  scope?: "vault" | "node";
  trigger?: ReactNode;
  triggerClassName?: string;
}

/**
 * Notion-style anchored 2-tab Share & Publish popover attached directly
 * to the Share button in every file/folder editor header.
 */
export function SharePopover({
  nodeId = null,
  scope = "node",
  trigger,
  triggerClassName,
}: SharePopoverProps) {
  const [open, setOpen] = useState(false);
  const visibility = useSidraConfigStore((s) => {
    const pub = s.config.publishing;
    if (scope === "node" && nodeId && pub.node_overrides[nodeId]?.visibility) {
      return pub.node_overrides[nodeId].visibility;
    }
    return pub.visibility;
  });
  const isLive = visibility === "public_listed" || visibility === "public_unlisted";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="document-share-trigger"
            className={
              triggerClassName ??
              "h-9 sm:h-7 px-2 gap-1.5 text-xs text-muted-foreground hover:text-primary data-[state=open]:bg-primary/15 data-[state=open]:text-primary"
            }
            title="Share & Publish"
            aria-label="Share"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
            {isLive && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0"
                aria-hidden="true"
              />
            )}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        data-testid="share-popover"
        className="w-[380px] max-w-[calc(100vw-24px)] p-0 rounded-xl border border-border/80 shadow-xl overflow-hidden"
      >
        <SharePopoverContent
          mode="popover"
          open={open}
          onOpenChange={setOpen}
          scopeOverride={nodeId ? scope : "vault"}
          nodeIdOverride={nodeId}
        />
      </PopoverContent>
    </Popover>
  );
}
