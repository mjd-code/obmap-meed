import { Compass, LayoutGrid, Network, Share2, Table2, Workflow } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import type {
  DeepExplorerViewKind,
  ReorganizeBy,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { openDeepExplorerTab } from "@/domains/workspace/shared/api/graphCanvasCommands";
import { useUIStore } from "@/domains/workspace/shared/stores/useUIStore";

const LENS_CHOICES: readonly { id: DeepExplorerViewKind; label: string; icon: typeof Network }[] = [
  { id: "graph", label: "Graph", icon: Network },
  { id: "diagram", label: "Diagram", icon: Workflow },
  { id: "table", label: "Table", icon: Table2 },
  { id: "cards", label: "Cards", icon: LayoutGrid },
];

const GROUP_OPTIONS: readonly ReorganizeBy[] = [
  "hierarchy",
  "properties",
  "tags",
  "backlinks",
  "keywords",
];

/** Compact Quick Share · Access · Versions & Deep Explorer Lens triggers for File Explorer Sidebar only. */
export function WorkspaceSidebarQuickActions() {
  const deepExplorer = useSidraConfigStore((s) => s.config.deep_explorer);
  const patchDeepExplorer = useSidraConfigStore((s) => s.patchDeepExplorer);

  return (
    <div className="flex items-center gap-0.5 pl-1 border-l border-sidebar-border">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        data-testid="sidebar-open-share-drawer"
        onClick={() => useUIStore.getState().openShareDrawer({ tab: "share" })}
        className="h-7 w-7 text-muted-foreground hover:text-primary"
        title="Share & Publish (Ctrl+Shift+S)"
        aria-label="Open Share and Publish"
      >
        <Share2 className="w-3.5 h-3.5" />
      </Button>

      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-testid="sidebar-quick-lens-trigger"
            className="h-7 w-7 text-muted-foreground hover:text-primary"
            title="Quick Deep Explorer Lens & Group By"
            aria-label="Quick Deep Explorer Lens"
          >
            <Compass className="w-3.5 h-3.5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-3 space-y-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-foreground">Quick Deep Explorer Lens</p>
            <div className="grid grid-cols-2 gap-1.5">
              {LENS_CHOICES.map((choice) => {
                const Icon = choice.icon;
                const active = deepExplorer.default_view === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => openDeepExplorerTab(choice.id)}
                    className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border bg-card hover:bg-muted text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{choice.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="sidra-text-2xs font-medium text-muted-foreground">Group By / Reorganize</p>
            <div className="flex flex-wrap gap-1">
              {GROUP_OPTIONS.map((group) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => {
                    patchDeepExplorer({ reorganize_by: group });
                    openDeepExplorerTab();
                  }}
                  className={`rounded px-2 py-0.5 sidra-text-2xs capitalize border transition-colors ${
                    deepExplorer.reorganize_by === group
                      ? "border-primary bg-primary/12 text-primary font-semibold"
                      : "border-border bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  {group}
                </button>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
