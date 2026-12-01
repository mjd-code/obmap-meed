import { BookOpen, Search, X } from "lucide-react";
import type { NoteRecord } from "@/types/collaboration";
import type { PublicVaultInfo } from "@/domains/community/shared/api/PublicReaderService";
import { PublicFileTree } from "@/domains/community/components/PublicReaderFileTree";
import { Avatar, AvatarFallback, AvatarImage } from "@/global/ui/avatar";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Input } from "@/global/ui/input";
import { useBrandConfig } from "@/global/config/brand.config";

interface PublicReaderSidebarProps {
  vaultInfo: PublicVaultInfo;
  currentUsername: string;
  publishedNotes: NoteRecord[];
  activeNoteId: string | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectNode: (note: NoteRecord) => void;
  isOpen: boolean;
  onClose: () => void;
}

/** Semantic navigation drawer and desktop tree sidebar for Public Reader. */
export function PublicReaderSidebar({
  vaultInfo,
  currentUsername,
  publishedNotes,
  activeNoteId,
  searchQuery,
  onSearchChange,
  onSelectNode,
  isOpen,
  onClose,
}: PublicReaderSidebarProps) {
  const brand = useBrandConfig();

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 md:hidden animate-in fade-in duration-200"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Daftar dokumen publik"
        className={`fixed inset-y-0 left-0 z-50 h-dvh w-[85vw] max-w-[320px] md:static md:z-auto md:h-auto md:w-64 border-r border-border bg-card flex flex-col shrink-0 transition-transform duration-200 overflow-hidden shadow-2xl md:shadow-none ${
          isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {/* Header Khusus Drawer Mobile (Hanya Tampil di <md) */}
        <div className="p-3 px-4 border-b border-border/80 bg-muted/30 flex items-center justify-between shrink-0 md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar className="w-5 h-5 border border-border shrink-0">
              {vaultInfo.owner.avatarUrl && <AvatarImage src={vaultInfo.owner.avatarUrl} alt={currentUsername} />}
              <AvatarFallback className="sidra-text-2xs bg-primary/10 text-primary font-bold">
                {currentUsername.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className="text-xs font-semibold text-foreground truncate">
              {vaultInfo.name}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
            onClick={onClose}
            aria-label="Tutup Menu"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Search Box Header */}
        <div className="p-2.5 border-b border-border/80 bg-card shrink-0">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              aria-label="Cari catatan publik di direktori"
              placeholder="Cari di direktori..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8 h-8 text-xs bg-background/60"
            />
          </div>
        </div>

        {/* Scrollable Tree Area */}
        <nav
          aria-label="Navigasi Catatan Publik"
          className="flex-1 min-h-0 overflow-y-auto p-1.5 scrollbar-thin"
        >
          <PublicFileTree
            notes={publishedNotes}
            activeNoteId={activeNoteId}
            onSelectNode={onSelectNode}
            searchQuery={searchQuery}
          />
        </nav>

        {/* Pinned Minimalist Footer */}
        <div className="p-2.5 px-3 border-t border-border/70 bg-muted/20 flex items-center justify-between text-xs text-muted-foreground shrink-0 select-none">
          <div className="flex items-center gap-1.5 font-medium sidra-text-xs">
            <BookOpen className="w-3.5 h-3.5 text-primary" />
            <span>{publishedNotes.length} Dokumen Terbit</span>
          </div>
          <Badge variant="secondary" className="sidra-text-2xs h-4 font-mono px-1.5">
            {brand.name}
          </Badge>
        </div>
      </aside>
    </>
  );
}
