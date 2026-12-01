import React from "react";
import { Folder, Plus } from "lucide-react";
import { Button } from "@/global/ui/button";

interface GraphFolderEmptyStateProps {
  searchQuery: string;
  onCreateFile: () => void;
  onCreateFolder: () => void;
}

export const GraphFolderEmptyState: React.FC<GraphFolderEmptyStateProps> = ({
  searchQuery,
  onCreateFile,
  onCreateFolder,
}) => (
  <div className="py-8 text-center text-xs text-muted-foreground space-y-3">
    <p>
      {searchQuery
        ? "Tidak ada file yang cocok dengan pencarian."
        : "Folder ini masih kosong."}
    </p>
    {!searchQuery && (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={onCreateFile}>
          <Plus className="w-3.5 h-3.5" /> Catatan Baru
        </Button>
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1.5" onClick={onCreateFolder}>
          <Folder className="w-3.5 h-3.5" /> Subfolder
        </Button>
      </div>
    )}
  </div>
);
