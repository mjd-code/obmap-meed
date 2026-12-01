import { useMemo, useState } from "react";
import { Link2 } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { useTranslation } from "@/global/i18n";
import { PublicInteractiveGraph } from "@/domains/community/components/PublicReaderInteractiveGraph";
import { ScholarConstellationLegendBar } from "@/domains/community/components/ScholarConstellationLegendBar";
import type { LearnerProgressRow } from "@/domains/community/shared/api/SocialWorksService";
import type {
  CommunityArtifactItem,
  CommunityCitationRecord,
} from "@/domains/community/shared/utils/communityCatalogData";
import {
  buildSkillConstellationData,
  type VitalityBand,
} from "@/domains/community/shared/utils/skillConstellationEngine";
import type { GraphData, Node } from "@/domains/graph/shared/utils/graph.types";
import type { NoteRecord } from "@/types/collaboration";

export function ScholarConstellationTab({
  scholarHandle,
  scholarName,
  graph,
  notes,
  works = [],
  citations = [],
  learnerProgress = [],
  onOpenArticle,
  onOpenVaults,
}: {
  scholarHandle: string;
  scholarName: string;
  graph: GraphData;
  notes: NoteRecord[];
  works?: readonly CommunityArtifactItem[];
  citations?: readonly CommunityCitationRecord[];
  learnerProgress?: readonly LearnerProgressRow[];
  onOpenArticle?: (note: NoteRecord) => void;
  onOpenVaults: () => void;
}) {
  const { t } = useTranslation();
  const [vitalityFilter, setVitalityFilter] = useState<"all" | VitalityBand>("all");

  const constellation = useMemo(
    () =>
      buildSkillConstellationData({
        constellationGraph: graph,
        constellationNotes: notes,
        works,
        citations,
        learnerProgress,
      }),
    [citations, graph, learnerProgress, notes, works],
  );

  const filteredGraph = useMemo<GraphData>(() => {
    if (vitalityFilter === "all") return constellation.graph;
    const allowedIds = new Set(
      constellation.graph.nodes
        .filter((n) => constellation.nodeMetrics[n.id]?.vitalityBand === vitalityFilter)
        .map((n) => n.id),
    );
    const endpointId = (ep: string | Node) => (typeof ep === "string" ? ep : ep.id);
    return {
      nodes: constellation.graph.nodes.filter((n) => allowedIds.has(n.id)),
      links: constellation.graph.links.filter(
        (l) => allowedIds.has(endpointId(l.source)) && allowedIds.has(endpointId(l.target)),
      ),
    };
  }, [constellation, vitalityFilter]);

  return (
    <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Konstelasi Lintas-Vault · {scholarHandle}</h2>
        <Badge variant="info" className="sidra-text-2xs">
          {filteredGraph.nodes.length} Simpul · {filteredGraph.links.length} Tautan
        </Badge>
      </div>

      {constellation.summary.totalNodes > 0 && (
        <ScholarConstellationLegendBar
          summary={constellation.summary}
          activeFilter={vitalityFilter}
          onFilterChange={setVitalityFilter}
        />
      )}

      {constellation.summary.totalNodes === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-12 text-center text-xs text-muted-foreground">
          Belum ada simpul catatan publik untuk memproyeksikan graf konstelasi interaktif.
        </p>
      ) : filteredGraph.nodes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-12 text-center text-xs text-muted-foreground">
          {t("constellation.emptyFilter")}
        </p>
      ) : (
        <div className="h-[380px] rounded-xl border border-border overflow-hidden">
          <PublicInteractiveGraph
            graphData={filteredGraph}
            publishedNotes={notes}
            vaultName={scholarName}
            onOpenArticle={(note) => {
              if (onOpenArticle) {
                onOpenArticle(note);
              } else {
                onOpenVaults();
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

export function ScholarCitationsTab({
  orcid,
  citations,
}: {
  orcid?: string | null;
  citations: readonly CommunityCitationRecord[];
}) {
  const incoming = citations.filter((c) => c.direction === "incoming");
  const outgoing = citations.filter((c) => c.direction !== "incoming");

  return (
    <div className="space-y-4">
      <div data-testid="scholar-cited-by-section" className="rounded-2xl border border-border/80 bg-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">
            Cited By (Incoming Citations){orcid ? ` · ORCID ${orcid}` : ""}
          </h2>
          <Badge variant="outline" className="sidra-text-2xs">
            {incoming.length}
          </Badge>
        </div>
        {incoming.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
            Belum ada sitasi lintas-vault masuk (<code className="font-mono">cross_vault_citations</code>).
          </p>
        ) : (
          <div className="space-y-2">
            {incoming.map((cit) => (
              <div key={cit.id} data-citation-direction="incoming" className="rounded-xl bg-muted/35 px-4 py-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate font-medium text-foreground">
                    <Link2 className="h-3.5 w-3.5 inline mr-1.5 text-primary" />
                    {cit.targetWorkTitle ?? cit.noteTitle}
                  </p>
                  {cit.contextExcerpt && (
                    <p className="sidra-text-2xs text-muted-foreground italic truncate">"{cit.contextExcerpt}"</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {cit.relationType && (
                    <Badge variant="success" className="sidra-text-2xs capitalize">{cit.relationType}</Badge>
                  )}
                  <Badge variant="info" className="sidra-text-2xs">{cit.license}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div data-testid="scholar-references-section" className="rounded-2xl border border-border/80 bg-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">References (Outgoing Federated Links)</h2>
          <Badge variant="outline" className="sidra-text-2xs">
            {outgoing.length}
          </Badge>
        </div>
        {outgoing.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
            Belum ada sitasi terfederasi <code className="font-mono">[[@username/vault/note]]</code> terdeteksi pada catatan publik.
          </p>
        ) : (
          <div className="space-y-2">
            {outgoing.map((cit) => (
              <div key={cit.id} data-citation-direction="outgoing" className="rounded-xl bg-muted/35 px-4 py-3 flex items-center justify-between gap-2 text-xs">
                <span className="truncate">
                  <Link2 className="h-3.5 w-3.5 inline mr-1.5 text-primary" />
                  {cit.noteTitle} merujuk <code>{cit.targetWikilink}</code>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {cit.relationType && (
                    <Badge variant="outline" className="sidra-text-2xs capitalize">{cit.relationType}</Badge>
                  )}
                  <Badge variant="info" className="sidra-text-2xs">{cit.license}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
