import { CheckSquare, ChevronDown, ChevronRight, Folder, Globe, Lock, Square, Unlock } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import type { PublishTreeRow } from "@/domains/settings/shared/hooks/usePublishTreeMatrixController";
import type { PresentationLens, PublishVisibility } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import type { KeyboardEvent } from "react";

const FORMAT_CHOICES: readonly { id: PresentationLens | "inherit"; label: string }[] = [
  { id: "inherit", label: "Ikuti Vault" },
  { id: "atlas", label: "Atlas" },
  { id: "publication", label: "Publication" },
  { id: "course", label: "Course" },
  { id: "template", label: "Template" },
];

interface PublishTreeMatrixRowProps {
  row: PublishTreeRow;
  index: number;
  checked: boolean;
  onToggleExpand: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onUpdateOverride: (id: string, vis: PublishVisibility, lens?: PresentationLens) => void;
  onRequestPublishFolder: (id: string) => void;
  onUnpublishFolder: (id: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>, index: number, row: PublishTreeRow) => void;
}

export function PublishTreeMatrixRow({
  row,
  index,
  checked,
  onToggleExpand,
  onToggleSelect,
  onUpdateOverride,
  onRequestPublishFolder,
  onUnpublishFolder,
  onKeyDown,
}: PublishTreeMatrixRowProps) {
  const isFolder = row.type === "folder";

  return (
    <div
      role="row"
      aria-level={row.depth + 1}
      aria-expanded={isFolder ? row.isExpanded : undefined}
      tabIndex={0}
      data-treegrid-row-index={index}
      data-publish-note-id={row.id}
      onKeyDown={(e) => onKeyDown(e, index, row)}
      style={{ paddingLeft: `${Math.min(row.depth, 6) * 16 + 12}px` }}
      className="pr-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
    >
      <div className="flex items-center gap-2 min-w-0">
        {isFolder ? (
          <button
            type="button"
            aria-label={row.isExpanded ? `Collapse ${row.name}` : `Expand ${row.name}`}
            onClick={() => onToggleExpand(row.id)}
            className="shrink-0 text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            {row.isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            <Folder className="h-4 w-4 text-primary" />
          </button>
        ) : (
          <button
            type="button"
            aria-label={`Pilih ${row.name}`}
            onClick={() => onToggleSelect(row.id)}
            className="shrink-0 text-muted-foreground hover:text-primary"
          >
            {checked ? <CheckSquare className="h-4 w-4 text-primary" /> : <Square className="h-4 w-4" />}
          </button>
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-foreground truncate">{isFolder ? row.name : `${row.name}.md`}</p>
          <p className="sidra-text-2xs text-muted-foreground truncate">{isFolder ? "Folder subtree" : row.folderName}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
        {row.isPrivate ? (
          <Badge variant="warning" className="sidra-text-2xs gap-1"><Lock className="h-3 w-3" /> Private</Badge>
        ) : row.isPublished ? (
          <Badge variant="success" className="sidra-text-2xs gap-1"><Globe className="h-3 w-3" /> Published</Badge>
        ) : (
          <Badge variant="secondary" className="sidra-text-2xs">Draft</Badge>
        )}

        {!isFolder && (
          <select
            aria-label={`Public Format ${row.name}`}
            value={row.effectiveLens ?? "inherit"}
            onChange={(e) => {
              const val = e.target.value as PresentationLens | "inherit";
              onUpdateOverride(row.id, row.effectiveVisibility, val === "inherit" ? undefined : val);
            }}
            className="h-7 rounded-md border border-border bg-background px-2 sidra-text-2xs text-foreground [color-scheme:dark] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {FORMAT_CHOICES.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        )}

        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={row.isPrivate ? `Buka kunci private ${row.name}` : `Kunci private ${row.name}`}
          onClick={() => onUpdateOverride(row.id, row.isPrivate ? "shared" : "private", row.effectiveLens)}
          className={cn(row.isPrivate && "text-warning")}
        >
          {row.isPrivate ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
        </Button>

        {isFolder ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="default"
              data-testid={`publish-folder-${row.id}`}
              className="h-7 px-2.5 sidra-text-2xs"
              onClick={() => onRequestPublishFolder(row.id)}
            >
              Publish Folder
            </Button>
            {row.isPublished && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid={`unpublish-folder-${row.id}`}
                className="h-7 px-2 sidra-text-2xs"
                onClick={() => onUnpublishFolder(row.id)}
              >
                Unpublish
              </Button>
            )}
          </>
        ) : (
          <Button
            type="button"
            size="sm"
            variant={row.isPublished ? "outline" : "default"}
            className="h-7 px-2.5 sidra-text-2xs"
            onClick={() => {
              if (row.isPrivate) {
                toast.warning("Unlock private flag before publishing.");
                return;
              }
              onUpdateOverride(row.id, row.isPublished ? "shared" : "public_listed", row.effectiveLens);
            }}
          >
            {row.isPublished ? "Unpublish" : "Publish"}
          </Button>
        )}
      </div>
    </div>
  );
}
