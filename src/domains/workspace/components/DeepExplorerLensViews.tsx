import { ArrowUpRight, GitBranch, Network, Sparkles } from "lucide-react";
import { cn } from "@/global/utils";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import {
  DeepExplorerCardsView,
  DeepExplorerTableView,
  DeepExplorerTreeView,
} from "@/domains/workspace/components/DeepExplorerTableAndCardsViews";
import type {
  DeepExplorerViewKind,
  GraphSolverKind,
  ReorganizeBy,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import {
  DIAGRAM_SOLVERS,
  type DeepExplorerGroup,
  type DeepExplorerItem,
  type DeterministicDiagramEdge,
  type DeterministicDiagramNode,
} from "@/domains/workspace/shared/utils/deepExplorerTypes";

export interface DeepExplorerLensViewsProps {
  activeLens: DeepExplorerViewKind;
  reorganizeBy: ReorganizeBy;
  items: DeepExplorerItem[];
  groups: DeepExplorerGroup[];
  diagramSolver: GraphSolverKind;
  diagramLayout: {
    nodes: DeterministicDiagramNode[];
    edges: DeterministicDiagramEdge[];
  };
  onChangeDiagramSolver: (solver: GraphSolverKind) => void;
  onSelectItem: (item: DeepExplorerItem) => void;
  onCycleEpistemicStatus?: (item: DeepExplorerItem) => void;
  onOpenInteractiveCanvas?: (mode: "graph" | "mindmap") => void;
}

export function DeepExplorerLensViews({
  activeLens,
  reorganizeBy,
  items,
  groups,
  diagramSolver,
  diagramLayout,
  onChangeDiagramSolver,
  onSelectItem,
  onCycleEpistemicStatus,
  onOpenInteractiveCanvas,
}: DeepExplorerLensViewsProps) {
  const activeSolverMeta =
    DIAGRAM_SOLVERS.find((s) => s.id === diagramSolver) ?? DIAGRAM_SOLVERS[0];
  const itemById = new Map(items.map((item) => [item.id, item]));

  if (items.length === 0) {
    return (
      <div
        data-active-lens={activeLens}
        className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground"
      >
        Tidak ada node yang cocok dengan filter cabang, kedalaman, atau pencarian saat ini.
      </div>
    );
  }

  return (
    <div data-active-lens={activeLens} className="space-y-4">
      {activeLens === "graph" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-border/70 bg-card/70 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Network className="h-4 w-4 text-primary shrink-0" />
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Interactive Canvas2D Delegation ({items.length} node, {diagramLayout.edges.length} edge)
                </p>
                <p className="sidra-text-2xs text-muted-foreground">
                  Semua kanvas spasial (`Free-Force` &amp; deterministic solvers) dijalankan di engine Canvas2D interaktif penuh.
                </p>
              </div>
            </div>
            {onOpenInteractiveCanvas && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-testid="explorer-open-interactive-canvas"
                className="h-7 px-2.5 sidra-text-2xs gap-1"
                onClick={() => onOpenInteractiveCanvas("graph")}
              >
                Buka Canvas2D Interaktif <ArrowUpRight className="h-3 w-3" />
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {groups.map((group) => (
              <div
                key={group.key}
                data-explorer-group={group.key}
                className="rounded-xl border border-border/70 bg-card p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold inline-flex items-center gap-1.5 text-primary truncate">
                    <GitBranch className="h-3.5 w-3.5 shrink-0" /> {group.key}
                  </span>
                  <Badge variant="secondary" className="sidra-text-2xs">
                    {group.items.length} node
                  </Badge>
                </div>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Buka ${item.name}`}
                    onClick={() => onSelectItem(item)}
                    className="w-full text-left sidra-text-2xs text-muted-foreground hover:text-foreground truncate block py-0.5"
                  >
                    {item.name}{" "}
                    <span className="text-info">
                      ({item.backlinks[0] ?? (item.outgoingLinks[0] || "standalone")})
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeLens === "diagram" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {DIAGRAM_SOLVERS.map((solver) => (
                <button
                  key={solver.id}
                  type="button"
                  data-diagram-solver={solver.id}
                  onClick={() => onChangeDiagramSolver(solver.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-full sidra-text-2xs font-medium border transition-colors",
                    diagramSolver === solver.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card text-muted-foreground border-border hover:text-foreground",
                  )}
                >
                  {solver.label}
                </button>
              ))}
            </div>
            {onOpenInteractiveCanvas && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2.5 sidra-text-2xs gap-1"
                onClick={() => onOpenInteractiveCanvas("mindmap")}
              >
                Buka Solver di Canvas2D <ArrowUpRight className="h-3 w-3" />
              </Button>
            )}
          </div>

          <div
            data-testid="deterministic-solver-projection"
            data-active-solver={diagramSolver}
            className="rounded-xl border border-border/70 bg-card/70 p-3 space-y-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {diagramLayout.nodes.map((node) => {
                const matchedItem = itemById.get(node.id);
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-label={matchedItem ? `Buka ${node.label}` : node.label}
                    onClick={() => matchedItem && onSelectItem(matchedItem)}
                    className="text-left rounded-lg border border-primary/35 bg-card hover:border-primary px-2.5 py-2 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="sidra-text-xs font-semibold text-foreground truncate">
                        {node.label}
                      </p>
                      <p className="sidra-text-2xs text-muted-foreground truncate">
                        {node.group} · depth {node.depth}
                      </p>
                    </div>
                    <Badge variant="outline" className="sidra-text-2xs font-mono shrink-0">
                      ({node.x},{node.y})
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="sidra-text-2xs text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
            Solver deterministik <strong className="text-foreground">{activeSolverMeta.label}</strong>:{" "}
            {activeSolverMeta.description}
          </p>
        </div>
      )}

      {activeLens === "table" && (
        <DeepExplorerTableView
          reorganizeBy={reorganizeBy}
          groups={groups}
          onSelectItem={onSelectItem}
          onCycleEpistemicStatus={onCycleEpistemicStatus}
        />
      )}

      {activeLens === "cards" && (
        <DeepExplorerCardsView groups={groups} onSelectItem={onSelectItem} />
      )}

      {activeLens === "tree" && (
        <DeepExplorerTreeView
          reorganizeBy={reorganizeBy}
          groups={groups}
          onSelectItem={onSelectItem}
          onCycleEpistemicStatus={onCycleEpistemicStatus}
        />
      )}
    </div>
  );
}
