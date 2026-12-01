/**
 * Canvas & Explorer Views Visual Engine Workbench (`vault_canvas_views`, <= 240 lines).
 * Brings 100% parity with GraphFloatingDock: Visual Solver Cards, ColorEngineControls,
 * AtmosphereControls, Forces, GlobalTemplatesPanel, & Sticky Mini Canvas2D Live Preview.
 */

import { useEffect, useRef, useState } from "react";
import { BarChart3, Circle, LayoutGrid, Link2, Palette, RotateCcw, Sparkles, Zap } from "lucide-react";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/global/ui/tabs";
import { HelpHint } from "@/global/components/HelpHint";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";
import { LayoutEngineTab } from "@/domains/graph/components/GraphLayoutEngineTab";
import { NodeStylingTab } from "@/domains/graph/components/GraphNodeStylingTab";
import { ColorEngineControls } from "@/domains/graph/components/GraphColorEngineControls";
import { LinkStylingTab } from "@/domains/graph/components/GraphLinkStylingTab";
import { AtmosphereControls } from "@/domains/graph/components/GraphAtmosphereControls";
import { FreeForceControls } from "@/domains/graph/components/GraphFreeForceControls";
import { GlobalTemplatesPanel } from "@/domains/graph/components/GraphGlobalTemplatesPanel";
import { AnalyticsTab } from "@/domains/graph/components/GraphAnalyticsTab";
import { useGraphStore } from "@/domains/graph/shared/stores/useGraphStore";
import { useGraphInteractionStore } from "@/domains/graph/shared/stores/useGraphInteractionStore";
import type { LayoutMode } from "@/domains/graph/shared/utils/graph.types";

const SOLVER_CARDS: readonly { mode: LayoutMode; label: string; kind: "organic" | "deterministic" }[] = [
  { mode: "free-force", label: "Free-Force", kind: "organic" },
  { mode: "mindmap", label: "Mindmap", kind: "deterministic" },
  { mode: "org-chart", label: "Org Chart", kind: "deterministic" },
  { mode: "brace-map", label: "Brace Map", kind: "deterministic" },
  { mode: "timeline", label: "Timeline", kind: "deterministic" },
  { mode: "fishbone", label: "Fishbone", kind: "deterministic" },
];

const TAB_ITEMS = [
  { value: "layout", icon: LayoutGrid, label: "Solvers" },
  { value: "nodes", icon: Circle, label: "Nodes & Color" },
  { value: "links", icon: Link2, label: "Links & Atmosphere" },
  { value: "forces", icon: Zap, label: "Forces" },
  { value: "templates", icon: Palette, label: "Templates & Stats" },
] as const;

export function GraphEngineSettings() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("layout");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const {
    config,
    stats,
    updateNodeConfig,
    updateLinkConfig,
    updateTopologyConfig,
    updateTopologyStyle,
    updateForceConfig,
    updateHierarchyConfig,
    updateAtmosphereConfig,
    setConfig,
    resetConfig,
  } = useGraphStore();
  const { layoutMode, orientation, setLayoutMode, setOrientation } = useGraphInteractionStore();
  const isOrganic = layoutMode === "free-force";

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#8b5cf6";
    ctx.lineWidth = 1.5;
    const pts: Array<[number, number]> =
      layoutMode === "timeline"
        ? [[35, 60], [95, 60], [155, 60], [210, 60]]
        : isOrganic
          ? [[120, 60], [50, 30], [190, 32], [65, 95], [180, 92]]
          : [[45, 60], [135, 25], [135, 60], [135, 95], [210, 42]];
    for (let i = 1; i < pts.length; i += 1) {
      ctx.beginPath();
      const [sx, sy] = layoutMode === "timeline" ? pts[i - 1] : pts[0];
      ctx.moveTo(sx, sy);
      ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
    pts.forEach(([x, y], i) => {
      ctx.fillStyle = i === 0 ? "#facc15" : "#a78bfa";
      ctx.beginPath();
      ctx.arc(x, y, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [isOrganic, layoutMode, config.hierarchy.preset]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <HelpHint topic="canvas-layout" />
          <p className="text-xs text-muted-foreground">
            Configure Free-Force physics, deterministic solvers, Color Engine, &amp; Atmosphere parity.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={resetConfig} className="h-7 px-2.5 text-xs">
          <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reset
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2" data-testid="visual-solver-cards">
        {SOLVER_CARDS.map((card) => {
          const active = layoutMode === card.mode;
          return (
            <button
              key={card.mode}
              type="button"
              data-solver-card={card.mode}
              onClick={() => setLayoutMode(card.mode)}
              className={cn(
                "rounded-lg border p-2 text-left transition-colors space-y-1",
                active ? "border-primary bg-primary/12 ring-1 ring-primary/30" : "border-border bg-background hover:bg-muted/40",
              )}
            >
              <p className="text-xs font-semibold text-foreground">{card.label}</p>
              <Badge variant={card.kind === "organic" ? "info" : "outline"} className="sidra-text-2xs px-1 py-0">
                {card.kind === "organic" ? t("settings.canvasViews.organicBadge") : t("settings.canvasViews.deterministicBadge")}
              </Badge>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_250px] gap-4 items-start">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="min-w-0">
          <TabsList className="inline-flex h-auto min-h-9 w-full flex-wrap justify-start gap-1 bg-muted/40 p-1">
            {TAB_ITEMS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5 text-xs">
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent id="deterministic-solvers" value="layout" className="mt-4">
            <LayoutEngineTab />
          </TabsContent>
          <TabsContent value="nodes" className="mt-4 space-y-4">
            <ColorEngineControls
              compact
              hierarchy={config.hierarchy}
              nodeConfig={config.nodes}
              onHierarchyUpdate={updateHierarchyConfig}
              onNodeConfigUpdate={updateNodeConfig}
            />
            <NodeStylingTab config={config.nodes} is3D={false} onUpdate={updateNodeConfig} />
          </TabsContent>
          <TabsContent value="links" className="mt-4 space-y-4">
            <AtmosphereControls
              atmosphere={config.atmosphere}
              linkConfig={config.links}
              nodeConfig={config.nodes}
              onAtmosphereUpdate={updateAtmosphereConfig}
              onLinkUpdate={updateLinkConfig}
              onNodeUpdate={updateNodeConfig}
            />
            <LinkStylingTab
              config={config.links}
              topologyConfig={config.topology}
              is3D={false}
              onUpdate={updateLinkConfig}
              onTopologyUpdate={updateTopologyConfig}
              onTopologyStyleUpdate={updateTopologyStyle}
            />
          </TabsContent>
          <TabsContent value="forces" className="mt-4">
            <FreeForceControls forces={config.forces} onUpdate={updateForceConfig} />
          </TabsContent>
          <TabsContent value="templates" className="mt-4 space-y-4">
            <GlobalTemplatesPanel
              config={config}
              layout={layoutMode}
              orientation={orientation}
              onLayoutChange={setLayoutMode}
              onOrientationChange={setOrientation}
              setConfig={setConfig}
              resetConfig={resetConfig}
            />
            <AnalyticsTab stats={stats} />
          </TabsContent>
        </Tabs>

        <aside className="rounded-xl border border-border bg-card/60 p-3 space-y-2.5 lg:sticky lg:top-4" data-testid="canvas-settings-live-preview">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-primary" /> Live Solver Preview
            </span>
            <Badge variant="outline" className="sidra-text-2xs font-mono">{layoutMode}</Badge>
          </div>
          <canvas ref={canvasRef} width={240} height={120} className="w-full h-28 rounded-lg border border-border bg-background/80" />
          <div className="sidra-text-2xs text-muted-foreground flex items-center justify-between">
            <span>Palette: {config.hierarchy.preset}</span>
            <span><BarChart3 className="inline h-3 w-3 mr-0.5" />{stats.totalCount} links</span>
          </div>
        </aside>
      </div>

      <div id="keyboard-navigation" className="rounded-lg border border-border/70 bg-muted/20 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">Canvas Keyboard &amp; Camera Shortcuts</span>
        <span className="sidra-text-2xs text-muted-foreground font-mono">
          Pan/Zoom Canvas · Arrow Node Focus · Ctrl+Shift+G/M/E · {isOrganic ? "Free-Force D3 Active" : "Deterministic fx/fy Locked"}
        </span>
      </div>
    </div>
  );
}
