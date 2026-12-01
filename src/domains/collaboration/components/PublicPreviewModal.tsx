import { useEffect, useMemo, useState } from "react";
import { Eye, ShieldCheck } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/global/ui/dialog";
import type { Node } from "@/global/types/graph.types";
import { slugifyPublicSegment } from "@/global/utils/publicUrl";
import type { NoteRecord, PublishedWorkScope } from "@/types/collaboration";
import type { PresentationLens } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { computeSubtreePublishPlan } from "@/domains/collaboration/shared/api/VaultPublishService";
import { PublicBreadcrumbs } from "@/domains/community/components/PublicReaderBreadcrumbs";
import { PublicFolderOverview } from "@/domains/community/components/PublicReaderFolderOverview";
import { PublicMarkdownReader } from "@/domains/community/components/PublicReaderMarkdownReader";
import { PublicReaderAsideRail } from "@/domains/community/components/PublicReaderAsideRail";
import { PublicReaderSidebar } from "@/domains/community/components/PublicReaderSidebar";
import type { PublicVaultInfo } from "@/domains/community/shared/api/PublicReaderService";
import {
  buildLocalNeighborhoodGraph,
  extractMarkdownToc,
} from "@/domains/community/shared/utils/markdownTocExtractor";

export interface PublicPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vaultName: string;
  vaultSlug: string;
  ownerHandle: string;
  ownerName: string;
  nodes: Node[];
  scope: PublishedWorkScope;
  initialNodeId?: string | null;
  publicFormat: PresentationLens;
  license: string;
}

export function PublicPreviewModal({
  open,
  onOpenChange,
  vaultName,
  vaultSlug,
  ownerHandle,
  ownerName,
  nodes,
  scope,
  initialNodeId,
  publicFormat,
  license,
}: PublicPreviewModalProps) {
  const plan = useMemo(
    () =>
      computeSubtreePublishPlan(nodes, {
        scope,
        rootLocalId: scope === "vault" ? null : initialNodeId ?? null,
      }),
    [initialNodeId, nodes, scope],
  );

  const previewNotes = useMemo<NoteRecord[]>(() => {
    const now = new Date().toISOString();
    const seen = new Set<string>();
    const combined = [...plan.ancestorFolders, ...plan.includedNodes].filter((n) => {
      if (seen.has(n.id)) return false;
      seen.add(n.id);
      return true;
    });
    return combined.map((n) => ({
      id: n.id,
      vault_id: vaultSlug || "preview-vault",
      slug: slugifyPublicSegment(n.name) || n.id,
      title: n.name.replace(/\.md$/i, "") || "Untitled",
      content: n.content || (n.type === "folder" ? "Folder Overview" : ""),
      frontmatter: {
        local_node_id: n.id,
        type: n.type,
        is_folder: n.type === "folder",
        parentId: n.parentId,
        depth: n.depth,
        tags: n.tags ?? [],
        public_format: publicFormat,
        license,
      },
      status: "published",
      version: 1,
      author_id: ownerHandle || "preview-owner",
      local_node_id: n.id,
      node_type: n.type,
      parent_local_id: n.parentId,
      depth: n.depth,
      published_at: now,
      created_at: now,
      updated_at: now,
    }));
  }, [license, ownerHandle, plan.ancestorFolders, plan.includedNodes, publicFormat, vaultSlug]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialNodeId && previewNotes.some((n) => n.id === initialNodeId)) {
      setSelectedId(initialNodeId);
    } else {
      setSelectedId(previewNotes.find((n) => n.node_type !== "folder")?.id ?? previewNotes[0]?.id ?? null);
    }
  }, [initialNodeId, open, previewNotes]);

  const activeNote = useMemo(
    () => previewNotes.find((n) => n.id === selectedId) ?? previewNotes[0] ?? null,
    [previewNotes, selectedId],
  );

  const cleanUsername = ownerHandle.replace(/^@/, "") || "scholar";
  const vaultInfo = useMemo<PublicVaultInfo>(
    () => ({
      id: vaultSlug || "preview-vault",
      ownerId: ownerHandle || "preview-owner",
      name: vaultName || "Untitled Vault",
      slug: vaultSlug || "vault",
      description: `Local preview (${publicFormat})`,
      visibility: "public_listed",
      defaultLicense: license,
      owner: { userId: "preview-owner", username: cleanUsername, fullName: ownerName, avatarUrl: null },
    }),
    [cleanUsername, license, ownerHandle, ownerName, publicFormat, vaultName, vaultSlug],
  );

  const slugMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of previewNotes) map.set(n.slug, n.title);
    return map;
  }, [previewNotes]);

  const tocItems = useMemo(() => extractMarkdownToc(activeNote?.content ?? ""), [activeNote?.content]);
  const localGraph = useMemo(
    () =>
      buildLocalNeighborhoodGraph(
        {
          nodes: previewNotes.map((n) => ({
            id: n.id,
            name: n.title,
            content: n.content,
            type: n.node_type ?? "file",
            parentId: n.parent_local_id ?? null,
            depth: n.depth ?? 0,
            tags: [],
          })),
          links: previewNotes
            .filter((n) => n.parent_local_id && previewNotes.some((p) => p.id === n.parent_local_id))
            .map((n) => ({ source: n.parent_local_id ?? "", target: n.id, type: "hierarchy" as const })),
        },
        activeNote?.id ?? null,
      ),
    [activeNote?.id, previewNotes],
  );

  const isFolder = activeNote?.node_type === "folder";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="public-preview-modal"
        className="w-[96vw] max-w-5xl h-[85vh] flex flex-col p-0 overflow-hidden bg-background"
      >
        <DialogHeader className="px-4 py-2.5 border-b border-border flex flex-row items-center justify-between gap-2 shrink-0 bg-muted/30">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="h-4 w-4 text-primary shrink-0" />
            <DialogTitle className="text-sm font-semibold truncate">
              Preview as Public · {vaultName}
            </DialogTitle>
          </div>
          <Badge variant="outline" data-testid="public-preview-hidden-count" className="sidra-text-2xs gap-1 shrink-0 mr-6">
            <ShieldCheck className="h-3 w-3 text-success" />
            {plan.excludedPrivateNodes.length} private item(s) hidden
          </Badge>
        </DialogHeader>

        <div className="flex-1 min-h-0 flex relative overflow-hidden">
          <PublicReaderSidebar
            vaultInfo={vaultInfo}
            currentUsername={cleanUsername}
            publishedNotes={previewNotes}
            activeNoteId={activeNote?.id ?? null}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectNode={(n) => setSelectedId(n.id)}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
          />
          <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-background">
            <PublicBreadcrumbs
              vaultName={vaultInfo.name}
              notes={previewNotes}
              activeNote={activeNote}
              onNavigateHome={() => setSelectedId(previewNotes[0]?.id ?? null)}
              onSelectNode={(n) => setSelectedId(n.id)}
            />
            <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6">
              {!activeNote ? (
                <p className="text-center py-12 text-xs text-muted-foreground">
                  No publishable items match this scope yet.
                </p>
              ) : isFolder ? (
                <PublicFolderOverview
                  folderNote={activeNote}
                  allNotes={previewNotes}
                  onSelectNode={(n) => setSelectedId(n.id)}
                  username={cleanUsername}
                  vaultSlug={vaultInfo.slug}
                  publishedSlugMap={slugMap}
                />
              ) : (
                <div className="max-w-5xl mx-auto flex flex-col lg:flex-row gap-6 items-start">
                  <article className="min-w-0 flex-1 space-y-4">
                    <h1 className="text-2xl font-bold text-foreground">{activeNote.title}</h1>
                    <PublicMarkdownReader
                      content={activeNote.content}
                      username={cleanUsername}
                      vaultSlug={vaultInfo.slug}
                      publishedSlugMap={slugMap}
                    />
                  </article>
                  <PublicReaderAsideRail
                    vaultInfo={vaultInfo}
                    activeNote={activeNote}
                    publishedNotes={previewNotes}
                    tocItems={tocItems}
                    localGraph={localGraph}
                    requestedVersion={1}
                    onSelectNote={(n) => setSelectedId(n.id)}
                    onOpenFullGraph={() => onOpenChange(false)}
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </DialogContent>
    </Dialog>
  );
}
