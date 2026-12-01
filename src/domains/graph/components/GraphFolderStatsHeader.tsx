import React from "react";
import type { Node } from "@/domains/graph/shared/utils/graph.types";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { Textarea } from "@/global/ui/textarea";
import { Badge } from "@/global/ui/badge";
import { Folder, FileText, Image, Globe, Search, Layers } from "lucide-react";

interface GraphFolderStatsHeaderProps {
  folderNode: Node;
  stats: { total: number; notes: number; subfolders: number; media: number };
  descriptionDraft: string;
  searchQuery: string;
  selectedCount: number;
  canPublish: boolean;
  onDescriptionChange: (val: string) => void;
  onDescriptionBlur: () => void;
  onSearchChange: (val: string) => void;
  onPublishFolder: (folder: Node) => void;
  onPublishSelected: () => void;
  onClearSelection: () => void;
}

export const GraphFolderStatsHeader: React.FC<GraphFolderStatsHeaderProps> = ({
  folderNode,
  stats,
  descriptionDraft,
  searchQuery,
  selectedCount,
  canPublish,
  onDescriptionChange,
  onDescriptionBlur,
  onSearchChange,
  onPublishFolder,
  onPublishSelected,
  onClearSelection,
}) => {
  return (
    <>
      <div className="w-full max-w-full min-w-0 rounded-lg border border-border/40 bg-muted/15 p-3 sm:p-3.5 space-y-2 sm:space-y-2.5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 sidra-text-xs sm:text-xs">
          <Badge variant="outline" className="gap-1.5 font-medium bg-background/50 px-2.5 py-0.5">
            <Layers className="w-3.5 h-3.5 text-primary" />
            Total: {stats.total} item
          </Badge>
          <Badge variant="outline" className="gap-1.5 font-medium bg-background/50 px-2.5 py-0.5">
            <FileText className="w-3.5 h-3.5 text-info" />
            {stats.notes} Catatan
          </Badge>
          <Badge variant="outline" className="gap-1.5 font-medium bg-background/50 px-2.5 py-0.5">
            <Folder className="w-3.5 h-3.5 text-warning" />
            {stats.subfolders} Subfolder
          </Badge>
          {stats.media > 0 && (
            <Badge variant="outline" className="gap-1.5 font-medium bg-background/50 px-2.5 py-0.5">
              <Image className="w-3.5 h-3.5 text-success" />
              {stats.media} Media
            </Badge>
          )}
        </div>

        <Textarea
          value={descriptionDraft}
          onChange={(e) => onDescriptionChange(e.target.value)}
          onBlur={onDescriptionBlur}
          placeholder="Tambahkan catatan atau deskripsi ringkas tentang folder ini..."
          className="w-full min-h-[50px] sm:min-h-[56px] max-h-[140px] bg-background/40 border-border/30 text-xs leading-relaxed placeholder:text-muted-foreground/40 focus-visible:ring-1 focus-visible:ring-offset-0 focus:outline-none resize-y rounded-md"
        />
      </div>

      <div className="w-full max-w-full min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
        <div className="relative flex-1 w-full md:max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground/60" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari file atau catatan dalam folder..."
            className="h-8 pl-8 text-xs bg-muted/20 border-border/40 focus-visible:ring-1 focus-visible:ring-offset-0 w-full"
          />
        </div>

        {canPublish && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onPublishFolder(folderNode)}
            className="h-7 text-xs font-medium gap-1.5 flex-1 sm:flex-initial"
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Publikasikan Folder</span>
          </Button>
        )}
      </div>

      {selectedCount > 0 && (
        <div className="sticky top-2 z-20 w-full max-w-full min-w-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2.5 sm:px-3.5 sm:py-2 rounded-lg bg-primary text-primary-foreground shadow-md animate-in fade-in slide-in-from-top-1 duration-150">
          <span className="text-xs font-medium">{selectedCount} item dipilih</span>
          <div className="flex items-center gap-2 justify-end w-full sm:w-auto">
            {canPublish && (
              <Button
                size="sm"
                variant="secondary"
                onClick={onPublishSelected}
                className="h-7 text-xs font-medium gap-1.5 flex-1 sm:flex-initial"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Publikasikan Terpilih ({selectedCount})</span>
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={onClearSelection}
              className="h-7 text-xs text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary/80 shrink-0"
            >
              Batal
            </Button>
          </div>
        </div>
      )}
    </>
  );
};
