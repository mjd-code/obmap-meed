// src/domains/community/components/PublicFolderOverview.tsx
import React, { useState, useMemo } from "react";
import type { NoteRecord } from "@/types/collaboration";
import { Folder, FolderOpen, FileText, Search, Layers, Calendar, ArrowRight } from "lucide-react";
import { Input } from "@/global/ui/input";
import { Badge } from "@/global/ui/badge";
import { PublicMarkdownReader } from "@/domains/community/components/PublicReaderMarkdownReader";

interface PublicFolderOverviewProps {
  folderNote: NoteRecord;
  allNotes: NoteRecord[];
  onSelectNode: (note: NoteRecord) => void;
  username?: string;
  vaultSlug?: string;
  publishedSlugMap?: Map<string, string>;
}

interface PublicOverviewFrontmatter {
  local_node_id?: string;
  type?: string;
  is_folder?: boolean;
  parentId?: string | null;
}

export const PublicFolderOverview: React.FC<PublicFolderOverviewProps> = ({
  folderNote,
  allNotes,
  onSelectNode,
  username = "",
  vaultSlug = "",
  publishedSlugMap,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const slugMap = useMemo(() => {
    if (publishedSlugMap) return publishedSlugMap;
    const map = new Map<string, string>();
    for (const n of allNotes) map.set(n.slug, n.title);
    return map;
  }, [allNotes, publishedSlugMap]);

  const folderFm = (folderNote.frontmatter as PublicOverviewFrontmatter | null) || {};
  const currentLocalId = folderNote.local_node_id || folderFm.local_node_id || folderNote.id;

  // Dapatkan semua anak langsung dari folder ini
  const childNodes = useMemo(() => {
    return allNotes.filter((n) => {
      if (n.id === folderNote.id) return false;
      const fm = (n.frontmatter as PublicOverviewFrontmatter | null) || {};
      return (
        n.parent_note_id === folderNote.id ||
        n.parent_local_id === currentLocalId ||
        n.parent_local_id === folderNote.id ||
        fm.parentId === currentLocalId ||
        fm.parentId === folderNote.id
      );
    });
  }, [allNotes, currentLocalId, folderNote.id]);

  // Pisahkan subfolder dan catatan
  const { subfolders, fileNotes } = useMemo(() => {
    const folders: NoteRecord[] = [];
    const files: NoteRecord[] = [];

    for (const child of childNodes) {
      const fm = (child.frontmatter as PublicOverviewFrontmatter | null) || {};
      const isFolder =
        child.node_type === "folder" || fm.type === "folder" || fm.is_folder === true;
      if (isFolder) folders.push(child);
      else files.push(child);
    }

    folders.sort((a, b) => a.title.localeCompare(b.title));
    files.sort((a, b) => a.title.localeCompare(b.title));

    return { subfolders: folders, fileNotes: files };
  }, [childNodes]);

  // Filter pencarian
  const filteredSubfolders = useMemo(() => {
    if (!searchQuery.trim()) return subfolders;
    const q = searchQuery.toLowerCase();
    return subfolders.filter((f) => f.title.toLowerCase().includes(q));
  }, [subfolders, searchQuery]);

  const filteredFileNotes = useMemo(() => {
    if (!searchQuery.trim()) return fileNotes;
    const q = searchQuery.toLowerCase();
    return fileNotes.filter((f) => f.title.toLowerCase().includes(q));
  }, [fileNotes, searchQuery]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Folder Header Banner */}
      <div className="p-5 md:p-6 rounded-2xl border border-border/80 bg-card shadow-sm space-y-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-warning/10 text-warning flex items-center justify-center shrink-0">
            <FolderOpen className="w-6 h-6" />
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground truncate">
              {folderNote.title}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Direktori publik • Menampilkan catatan dan subfolder terbit
            </p>
          </div>
        </div>

        {/* Badges Ringkasan */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50 text-xs">
          <Badge variant="outline" className="gap-1.5 font-medium bg-background/50">
            <Layers className="w-3.5 h-3.5 text-primary" />
            Total {childNodes.length} Item
          </Badge>
          <Badge variant="outline" className="gap-1.5 font-medium bg-background/50">
            <Folder className="w-3.5 h-3.5 text-warning" />
            {subfolders.length} Subfolder
          </Badge>
          <Badge variant="outline" className="gap-1.5 font-medium bg-background/50">
            <FileText className="w-3.5 h-3.5 text-info" />
            {fileNotes.length} Catatan
          </Badge>
        </div>

        {folderNote.content?.trim() && (
          <div className="pt-3 border-t border-border/50 text-xs sm:text-sm text-foreground/90">
            <PublicMarkdownReader
              content={folderNote.content}
              username={username}
              vaultSlug={vaultSlug}
              publishedSlugMap={slugMap}
            />
          </div>
        )}
      </div>

      {/* Filter Pencarian Internal Folder */}
      {childNodes.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label={`Cari di dalam folder ${folderNote.title}`}
            placeholder={`Cari di dalam folder ${folderNote.title}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs bg-card"
          />
        </div>
      )}

      {/* Bagian Subfolder (Bila Ada) */}
      {filteredSubfolders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-warning" />
            Subfolder ({filteredSubfolders.length})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {filteredSubfolders.map((sub) => {
              const subLocalId = (sub.frontmatter as PublicOverviewFrontmatter | null)?.local_node_id || sub.id;
              const subItemsCount = allNotes.filter((n) => {
                const pid = (n.frontmatter as PublicOverviewFrontmatter | null)?.parentId;
                return pid === subLocalId || pid === sub.id;
              }).length;

              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectNode(sub)}
                  className="w-full text-left group p-3.5 rounded-xl border border-border/80 bg-card hover:border-warning/50 hover:bg-accent/40 cursor-pointer transition-all flex items-center justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Folder className="w-5 h-5 text-warning shrink-0 group-hover:scale-105 transition-transform" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors">
                        {sub.title}
                      </div>
                      <div className="sidra-text-2xs text-muted-foreground mt-0.5">
                        {subItemsCount} item di dalam
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Bagian Catatan / Dokumen */}
      {filteredFileNotes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-info" />
            Catatan ({filteredFileNotes.length})
          </h2>

          <div className="border border-border/80 rounded-xl overflow-hidden bg-card divide-y divide-border/60">
            {filteredFileNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelectNode(note)}
                className="w-full text-left group flex items-center justify-between p-3 hover:bg-muted/50 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-primary shrink-0 opacity-80 group-hover:opacity-100" />
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-foreground truncate group-hover:text-primary transition-colors block">
                      {note.title}
                    </span>
                    {note.published_at && (
                      <span className="sidra-text-2xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        {new Date(note.published_at).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="sidra-text-2xs h-4 font-mono">
                    v{note.version}
                  </Badge>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground/30 group-hover:text-foreground group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* State Kosong */}
      {childNodes.length === 0 && (
        <div className="p-10 text-center rounded-2xl border border-dashed border-border text-muted-foreground text-xs space-y-2">
          <Folder className="w-8 h-8 mx-auto opacity-40 text-muted-foreground" />
          <p>Folder ini belum memiliki catatan terbit.</p>
        </div>
      )}
    </div>
  );
};