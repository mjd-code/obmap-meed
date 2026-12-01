import { ArrowRight, BookOpen, FileText, Folder } from "lucide-react";
import type { PublicVaultInfo } from "@/domains/community/shared/api/PublicReaderService";
import { Badge } from "@/global/ui/badge";
import type { NoteRecord } from "@/types/collaboration";

interface PublicVaultRootOverviewProps {
  vaultInfo: PublicVaultInfo;
  publishedNotes: NoteRecord[];
  onSelectNode: (note: NoteRecord) => void;
}

function isFolderRecord(n: NoteRecord): boolean {
  if (n.node_type === "folder") return true;
  const fm = (n.frontmatter as { type?: string; is_folder?: boolean } | null) || {};
  return fm.type === "folder" || fm.is_folder === true;
}

function getParentRef(n: NoteRecord): string | null {
  if (n.parent_note_id) return n.parent_note_id;
  if (n.parent_local_id) return n.parent_local_id;
  const fm = (n.frontmatter as { parentId?: string | null } | null) || {};
  return fm.parentId ?? null;
}

/** Root directory overview rendered at `/:username/:vaultSlug` when no note slug is requested. */
export function PublicVaultRootOverview({
  vaultInfo,
  publishedNotes,
  onSelectNode,
}: PublicVaultRootOverviewProps) {
  const knownIds = new Set<string>();
  for (const n of publishedNotes) {
    knownIds.add(n.id);
    if (n.local_node_id) knownIds.add(n.local_node_id);
  }

  const rootItems = publishedNotes.filter((n) => {
    const parent = getParentRef(n);
    return !parent || !knownIds.has(parent);
  });

  const displayItems = rootItems.length > 0 ? rootItems : publishedNotes;
  const rootFolders = displayItems.filter(isFolderRecord);
  const rootFiles = displayItems.filter((n) => !isFolderRecord(n));

  return (
    <div data-testid="public-vault-root-overview" className="min-w-0 flex-1 max-w-3xl space-y-6">
      <div className="space-y-2 pb-5 border-b border-border">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="sidra-text-2xs gap-1">
            <BookOpen className="h-3 w-3 text-primary" /> Vault Root
          </Badge>
          <Badge variant="secondary" className="sidra-text-2xs">
            {publishedNotes.length} published item(s)
          </Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">{vaultInfo.name}</h1>
        {vaultInfo.description && (
          <p className="text-sm text-muted-foreground leading-relaxed">{vaultInfo.description}</p>
        )}
      </div>

      {rootFolders.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Folders ({rootFolders.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rootFolders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                data-testid={`root-folder-card-${folder.slug}`}
                onClick={() => onSelectNode(folder)}
                className="text-left rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted/30 p-4 flex items-center justify-between gap-3 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Folder className="h-5 w-5 text-primary shrink-0" />
                  <span className="text-sm font-semibold text-foreground truncate">{folder.title}</span>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {rootFiles.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Notes ({rootFiles.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rootFiles.map((note) => (
              <button
                key={note.id}
                type="button"
                data-testid={`root-note-card-${note.slug}`}
                onClick={() => onSelectNode(note)}
                className="text-left rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted/30 p-4 flex items-center justify-between gap-3 transition-colors group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium text-foreground truncate">{note.title}</span>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** Synthesizes a root-level folder NoteRecord so `PublicReaderAsideRail` renders vault snapshot & cite controls. */
export function buildSyntheticRootNote(
  vaultInfo: PublicVaultInfo,
  version = 1,
): NoteRecord {
  return {
    id: vaultInfo.id,
    vault_id: vaultInfo.id,
    slug: vaultInfo.slug,
    title: vaultInfo.name,
    content: vaultInfo.description || "",
    frontmatter: { type: "folder", is_folder: true },
    node_type: "folder",
    status: "published",
    version,
    author_id: vaultInfo.ownerId,
    created_at: "",
    updated_at: "",
  };
}
