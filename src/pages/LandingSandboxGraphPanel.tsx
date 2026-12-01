import { useEffect, useRef } from "react";
import { ArrowRight, CheckCircle2, Circle, Network } from "lucide-react";
import type { SandboxModeId } from "@/domains/auth/shared/utils/localGuestSession";
import type { SandboxGraphEdge, SandboxGraphNode } from "@/pages/landingSandboxData";
import { useTranslation, type TranslationKey } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { cn } from "@/global/utils";

interface LandingSandboxGraphPanelProps {
  activeMode: SandboxModeId;
  activeNoteId: string;
  nodes: readonly SandboxGraphNode[];
  edges: readonly SandboxGraphEdge[];
  masteredUnits: Record<string, boolean>;
  onSelectNode: (nodeId: string, title: string, isNote: boolean) => void;
  onToggleStudyUnit: (unitId: string) => void;
  onContinueInLocalVault: (mode: SandboxModeId) => void;
}

export function LandingSandboxGraphPanel({
  activeMode,
  activeNoteId,
  nodes,
  edges,
  masteredUnits,
  onSelectNode,
  onToggleStudyUnit,
  onContinueInLocalVault,
}: LandingSandboxGraphPanelProps) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const byId = new Map(nodes.map((n) => [n.id, n]));
    ctx.strokeStyle = "rgba(120, 140, 220, 0.45)";
    ctx.lineWidth = 1.75;

    for (const edge of edges) {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      if (!from || !to) continue;
      ctx.beginPath();
      ctx.moveTo((from.xPercent / 100) * width, (from.yPercent / 100) * height);
      ctx.lineTo((to.xPercent / 100) * width, (to.yPercent / 100) * height);
      ctx.stroke();
    }
  }, [edges, nodes]);

  return (
    <div className="p-4 sm:p-5 flex flex-col gap-3 bg-muted/15">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 sidra-text-xs font-semibold text-foreground">
          <Network className="h-3.5 w-3.5 text-primary" />
          {t("sandbox.graphLabel")}
        </span>
        <div className="flex items-center gap-2">
          <Badge variant="outline" data-testid="sandbox-link-count" className="sidra-text-2xs font-mono">
            {t("sandbox.linksCount", { count: edges.length })}
          </Badge>
          <Badge variant="outline" className="sidra-text-2xs capitalize">
            {t("sandbox.activeModeLabel")} {t(`sandbox.mode.${activeMode}` as TranslationKey)}
          </Badge>
        </div>
      </div>

      <p data-testid="sandbox-mode-hint" className="sidra-text-xs text-muted-foreground">
        {t(`sandbox.modeHint.${activeMode}` as TranslationKey)}
      </p>

      <div
        data-testid="sandbox-graph-preview"
        data-sandbox-active-mode={activeMode}
        className="relative h-56 rounded-xl border border-border/80 bg-background/90 overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          width={480}
          height={224}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full pointer-events-none"
        />
        {edges.map((edge) => (
          <span
            key={`${edge.from}->${edge.to}`}
            data-sandbox-edge={`${edge.from}->${edge.to}`}
            className="sr-only"
          />
        ))}
        {nodes.map((node) => {
          const isSelected = node.id === activeNoteId;
          const mastered = Boolean(masteredUnits[node.id]);
          return (
            <button
              key={node.id}
              type="button"
              data-sandbox-node={node.title}
              data-sandbox-node-kind={node.isNote ? "note" : "emergent"}
              onClick={() => onSelectNode(node.id, node.title, node.isNote)}
              style={{ left: `${node.xPercent}%`, top: `${node.yPercent}%` }}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-1 sidra-text-2xs font-medium shadow-sm transition-all max-w-[140px] truncate",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/30"
                  : node.isNote
                    ? "border-border bg-card text-foreground hover:border-primary/60"
                    : "border-dashed border-primary/50 bg-primary/10 text-primary hover:bg-primary/20",
              )}
            >
              {activeMode === "study" && (mastered ? "✓ " : "○ ")}
              {node.title}
            </button>
          );
        })}
      </div>

      {activeMode === "study" && (
        <div className="rounded-lg border border-border/70 bg-background/80 p-2 flex flex-wrap items-center justify-between gap-2">
          <span className="sidra-text-2xs text-muted-foreground">
            {t("sandbox.studyToggleLabel")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {nodes
              .filter((n) => n.isNote)
              .map((n) => {
                const done = Boolean(masteredUnits[n.id]);
                return (
                  <button
                    key={n.id}
                    type="button"
                    data-sandbox-study-unit={n.id}
                    aria-pressed={done}
                    onClick={() => onToggleStudyUnit(n.id)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 sidra-text-2xs transition-colors",
                      done
                        ? "border-primary/40 bg-primary/10 text-primary font-medium"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {done ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
                    <span>{n.title}</span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      <div className="pt-1 flex justify-end">
        <Button
          type="button"
          size="sm"
          data-testid="sandbox-continue-local-btn"
          onClick={() => onContinueInLocalVault(activeMode)}
          className="gap-1.5 sidra-text-xs"
        >
          <span>{t("sandbox.continueLocal")}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
