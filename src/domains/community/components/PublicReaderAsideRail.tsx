import { ArrowDownLeft, ArrowUpRight, FolderTree, ListTree, Network } from "lucide-react";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";
import type { NoteRecord } from "@/types/collaboration";
import type { PublicVaultInfo } from "@/domains/community/shared/api/PublicReaderService";
import type {
  LocalNeighborhoodGraph,
  TocEntry,
} from "@/domains/community/shared/utils/markdownTocExtractor";
import { CiteWorkPopover } from "@/domains/community/components/CiteWorkPopover";
import { ContextualSparksPanel } from "@/domains/community/components/ContextualSparksPanel";

interface PublicReaderAsideRailProps {
  vaultInfo: PublicVaultInfo;
  activeNote: NoteRecord;
  publishedNotes: readonly NoteRecord[];
  tocItems: readonly TocEntry[];
  localGraph: LocalNeighborhoodGraph;
  requestedVersion: number | null;
  publishedWorkId?: string | null;
  snapshotSha256?: string | null;
  onSelectNote: (note: NoteRecord) => void;
  onOpenFullGraph: () => void;
}

/**
 * Contextual right rail inside PublicReader article view:
 * 1. Floating Table of Contents (TOC)
 * 2. Interactive 1-Hop Local Neighborhood Mini-Graph
 * 3. Snapshot digest (`?v=N`), Contextual Sparks & 1-Click Cite This Work
 */
export function PublicReaderAsideRail({
  vaultInfo,
  activeNote,
  publishedNotes,
  tocItems,
  localGraph,
  requestedVersion,
  publishedWorkId,
  snapshotSha256,
  onSelectNote,
  onOpenFullGraph,
}: PublicReaderAsideRailProps) {
  const { t } = useTranslation();

  const findNoteById = (nodeId: string) =>
    publishedNotes.find((n) => n.id === nodeId) ?? null;

  return (
    <aside
      data-testid="public-reader-aside-rail"
      aria-label={t("reader.tocTitle")}
      className="w-full lg:w-72 xl:w-80 shrink-0 space-y-4 lg:sticky lg:top-4 self-start"
    >
      {/* 1. Floating Table of Contents */}
      <section
        data-testid="public-reader-toc"
        className="rounded-xl border border-border/80 bg-card/85 p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="sidra-text-xs font-semibold text-foreground flex items-center gap-1.5">
            <ListTree className="h-3.5 w-3.5 text-primary" />
            <span>{t("reader.tocTitle")}</span>
          </h2>
          {tocItems.length > 0 && (
            <Badge variant="outline" className="sidra-text-2xs">
              {tocItems.length}
            </Badge>
          )}
        </div>

        {tocItems.length === 0 ? (
          <p className="sidra-text-2xs text-muted-foreground">{t("reader.tocEmpty")}</p>
        ) : (
          <nav aria-label={t("reader.tocTitle")} className="space-y-1 max-h-56 overflow-y-auto pr-1">
            {tocItems.map((entry) => (
              <button
                key={entry.id}
                type="button"
                data-toc-id={entry.id}
                onClick={() => {
                  const targetEl = document.getElementById(entry.id);
                  targetEl?.scrollIntoView?.({ behavior: "smooth", block: "start" });
                }}
                className={cn(
                  "block w-full text-left rounded-md px-2 py-1 sidra-text-2xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors truncate",
                  entry.level === 2 && "pl-4",
                  entry.level === 3 && "pl-6",
                )}
              >
                {entry.text}
              </button>
            ))}
          </nav>
        )}
      </section>

      {/* 2. Interactive 1-Hop Local Mini-Graph */}
      <section
        data-testid="public-reader-mini-graph"
        className="rounded-xl border border-border/80 bg-card/85 p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="sidra-text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Network className="h-3.5 w-3.5 text-primary" />
            <span>{t("reader.miniGraphTitle")}</span>
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="mini-graph-open-full"
            onClick={onOpenFullGraph}
            className="h-6 px-2 sidra-text-2xs text-primary"
          >
            {t("reader.openFullGraph")}
          </Button>
        </div>

        <div className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 sidra-text-2xs font-semibold text-primary truncate">
          {localGraph.centerNode?.name ?? activeNote.title}
        </div>

        {localGraph.neighbors.length === 0 ? (
          <p className="sidra-text-2xs text-muted-foreground">{t("reader.miniGraphEmpty")}</p>
        ) : (
          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {localGraph.neighbors.map((edge) => {
              const targetNote = findNoteById(edge.node.id);
              return (
                <button
                  key={edge.node.id}
                  type="button"
                  data-mini-graph-node-id={edge.node.id}
                  disabled={!targetNote}
                  onClick={() => targetNote && onSelectNote(targetNote)}
                  className="w-full flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background/70 hover:border-primary/50 px-2.5 py-1.5 text-left transition-colors disabled:opacity-60"
                >
                  <span className="flex items-center gap-1.5 min-w-0 sidra-text-2xs text-foreground">
                    {edge.direction === "incoming" ? (
                      <ArrowDownLeft className="h-3 w-3 text-info shrink-0" />
                    ) : edge.direction === "outgoing" ? (
                      <ArrowUpRight className="h-3 w-3 text-success shrink-0" />
                    ) : (
                      <FolderTree className="h-3 w-3 text-warning shrink-0" />
                    )}
                    <span className="truncate">{edge.node.name}</span>
                  </span>
                  <span className="sidra-text-2xs text-muted-foreground shrink-0 capitalize">
                    {edge.direction}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Snapshot Info, Contextual Sparks & 1-Click Cite */}
      {snapshotSha256 && (
        <div className="rounded-lg border border-border/70 bg-muted/20 px-3 py-2 flex items-center justify-between gap-2 sidra-text-2xs">
          <span className="text-muted-foreground">{t("reader.snapshotHashLabel")}</span>
          <code className="font-mono text-foreground">{snapshotSha256.slice(0, 12)}</code>
        </div>
      )}

      <ContextualSparksPanel
        artifactId={publishedWorkId || activeNote.id}
        publishedWorkId={publishedWorkId}
        targetNoteSlug={activeNote.slug}
      />

      <CiteWorkPopover
        mode="inline"
        authorName={vaultInfo.owner.fullName || `@${vaultInfo.owner.username}`}
        authorHandle={vaultInfo.owner.username}
        title={activeNote.title}
        vaultSlug={vaultInfo.slug}
        vaultTitle={vaultInfo.name}
        noteSlug={activeNote.slug}
        versionNumber={requestedVersion ?? activeNote.version}
        license={vaultInfo.defaultLicense}
        updatedAt={activeNote.published_at ?? activeNote.updated_at}
      />
    </aside>
  );
}
