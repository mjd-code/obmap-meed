import { BookOpen, GraduationCap, Network } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Progress } from "@/global/ui/progress";
import { cn } from "@/global/utils";
import type { LmsNodeStatus } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { AcademyCompetenceTreePanel } from "@/domains/workspace/components/AcademyCompetenceTreePanel";
import type { AcademyTreeNode } from "@/domains/workspace/shared/utils/academyVaultParser";
import type { GraphData } from "@/domains/graph/shared/utils/graph.types";
import type { LearnerProgressRow } from "@/domains/community/shared/api/SocialWorksService";
import type { NoteRecord } from "@/types/collaboration";
import type {
  CommunityArtifactItem,
  CommunityCitationRecord,
} from "@/domains/community/shared/utils/communityCatalogData";
import {
  ScholarCitationsTab,
  ScholarConstellationTab,
} from "@/domains/community/components/ScholarConstellationAndCitations";

export type KnowledgeSubView = "academy" | "constellation" | "citations";

const SUB_VIEWS: readonly {
  id: KnowledgeSubView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "academy", label: "Courses Taught", icon: GraduationCap },
  { id: "constellation", label: "Konstelasi Graf", icon: Network },
  { id: "citations", label: "Sitasi", icon: BookOpen },
];

interface ScholarKnowledgeJourneyPanelProps {
  subView: KnowledgeSubView;
  onChangeSubView: (next: KnowledgeSubView) => void;
  scholarHandle: string;
  scholarName: string;
  orcid?: string | null;
  masteryPct?: number | null;
  academyNodes: AcademyTreeNode[];
  academyStatuses: Record<string, LmsNodeStatus>;
  isOwner: boolean;
  effectiveVisitorView: boolean;
  constellationGraph: GraphData;
  constellationNotes: NoteRecord[];
  works?: readonly CommunityArtifactItem[];
  learnerProgress?: readonly LearnerProgressRow[];
  citations: readonly CommunityCitationRecord[];
  onOpenEditor: () => void;
  onOpenArticle: (note: NoteRecord) => void;
  onOpenVaults: () => void;
}

/**
 * Tab 3 (`Academy & Graf`) unifies Academy Competence Tree, Cross-Vault Interactive
 * Constellation Graph, and Federated Citations behind a crisp 3-pill sub-switcher.
 */
export function ScholarKnowledgeJourneyPanel({
  subView,
  onChangeSubView,
  scholarHandle,
  scholarName,
  orcid,
  masteryPct,
  academyNodes,
  academyStatuses,
  isOwner,
  effectiveVisitorView,
  constellationGraph,
  constellationNotes,
  works = [],
  learnerProgress = [],
  citations,
  onOpenEditor,
  onOpenArticle,
  onOpenVaults,
}: ScholarKnowledgeJourneyPanelProps) {
  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Sub-tampilan Academy dan Graf"
        className="inline-flex max-w-full overflow-x-auto no-scrollbar rounded-xl border border-border/80 bg-card p-1 gap-1"
      >
        {SUB_VIEWS.map((item) => {
          const Icon = item.icon;
          const active = subView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-knowledge-subview={item.id}
              onClick={() => onChangeSubView(item.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subView === "academy" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border/80 bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Courses Taught &amp; Curriculum</h2>
              <p className="sidra-text-2xs text-muted-foreground">
                Falsafah -&gt; Kurikulum -&gt; Silabus -&gt; RPS -&gt; Instruksi terhubung ke .sidra/config.json.
              </p>
            </div>
            {typeof masteryPct === "number" ? (
              <div className="min-w-[190px] space-y-1">
                <div className="flex justify-between sidra-text-2xs font-medium">
                  <span className="text-success">Mastery</span>
                  <span>{masteryPct}%</span>
                </div>
                <Progress value={masteryPct} className="h-1.5" />
              </div>
            ) : (
              <Badge variant="outline" className="sidra-text-2xs shrink-0">
                {academyNodes.length} Unit Kurikulum
              </Badge>
            )}
          </div>
          <AcademyCompetenceTreePanel
            externalNodes={academyNodes}
            externalStatuses={academyStatuses}
            readOnly={effectiveVisitorView || !academyNodes.length}
            onOpenAcademySettings={isOwner ? onOpenEditor : undefined}
          />
        </div>
      )}

      {subView === "constellation" && (
        <ScholarConstellationTab
          scholarHandle={scholarHandle}
          scholarName={scholarName}
          graph={constellationGraph}
          notes={constellationNotes}
          works={works}
          citations={citations}
          learnerProgress={learnerProgress}
          onOpenArticle={onOpenArticle}
          onOpenVaults={onOpenVaults}
        />
      )}

      {subView === "citations" && <ScholarCitationsTab orcid={orcid} citations={citations} />}
    </div>
  );
}
