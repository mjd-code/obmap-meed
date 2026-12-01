import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { useTranslation } from "@/global/i18n";
import { cn } from "@/global/utils";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  chromeLayoutService,
} from "@/domains/workspace/shared/api/ChromeLayoutService";
import type {
  AppearanceConfigBlock,
  InterfaceProfileId,
} from "@/domains/settings/shared/utils/sidraConfigV4.schema";

interface ShellWireframePreviewProps {
  chrome: AppearanceConfigBlock["chrome"]["desktop"];
  interfaceProfile: InterfaceProfileId;
}

const TOPBAR_CYCLE: AppearanceConfigBlock["chrome"]["desktop"]["topbar_mode"][] = ["full", "compact", "auto-hide", "hidden"];
const RIBBON_CYCLE: AppearanceConfigBlock["chrome"]["desktop"]["ribbon_position"][] = ["left", "right", "top", "bottom", "hidden"];
const STATUS_CYCLE: AppearanceConfigBlock["chrome"]["desktop"]["status_bar_position"][] = ["bottom", "top", "floating", "hidden"];
const TAB_CYCLE: AppearanceConfigBlock["chrome"]["desktop"]["tab_style"][] = ["classic", "minimal", "pills", "stacked"];

function nextOf<T>(arr: readonly T[], cur: T): T {
  const idx = arr.indexOf(cur);
  return arr[(idx + 1) % arr.length];
}

export function ShellWireframePreview({ chrome, interfaceProfile }: ShellWireframePreviewProps) {
  const { t } = useTranslation();
  const setInterfaceProfile = useUserPreferencesStore((s) => s.setInterfaceProfile);

  return (
    <div data-testid="shell-wireframe-preview" className="rounded-xl border border-border bg-background/70 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-foreground">Interactive Shell Wireframe</p>
          <p className="sidra-text-2xs text-muted-foreground">Click any shell zone below to cycle its position live.</p>
        </div>
        <div className="inline-flex flex-wrap items-center gap-1">
          {(["minimal", "balanced", "pro", "custom"] as const).map((prof) => (
            <Button
              key={prof}
              type="button"
              size="sm"
              data-wireframe-profile={prof}
              variant={interfaceProfile === prof ? "default" : "outline"}
              onClick={() => setInterfaceProfile(prof)}
              className="h-6 px-2 sidra-text-2xs capitalize"
            >
              {t(`settings.profile${prof.charAt(0).toUpperCase()}${prof.slice(1)}` as never)}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-border/80 bg-card/50 p-2 space-y-1.5">
        <button
          type="button"
          data-testid="wireframe-zone-topbar"
          onClick={() => chromeLayoutService.setTopBarMode(nextOf(TOPBAR_CYCLE, chrome.topbar_mode), "desktop")}
          className="w-full rounded border border-border/70 bg-muted/30 hover:bg-muted/60 px-2.5 py-1 flex items-center justify-between text-[11px] transition-colors"
        >
          <span className="font-medium">TopBar</span>
          <Badge variant="outline" className="sidra-text-2xs font-mono">{chrome.topbar_mode}</Badge>
        </button>

        <div className="grid grid-cols-[auto_1fr_auto] gap-1.5 items-stretch min-h-[76px]">
          <button
            type="button"
            data-testid="wireframe-zone-ribbon"
            onClick={() => chromeLayoutService.setRibbonPosition(nextOf(RIBBON_CYCLE, chrome.ribbon_position))}
            className={cn(
              "rounded border border-primary/30 bg-primary/10 hover:bg-primary/20 px-2 py-1 text-[10px] font-medium flex flex-col items-center justify-center transition-colors",
              chrome.ribbon_position === "right" && "order-3",
            )}
          >
            <span>Ribbon</span>
            <span className="font-mono text-primary">{chrome.ribbon_position}</span>
          </button>

          <div className="order-2 rounded border border-border/60 bg-background/80 p-2 flex flex-col justify-between gap-1.5">
            <button
              type="button"
              data-testid="wireframe-zone-tabs"
              onClick={() => chromeLayoutService.setTabStyle(nextOf(TAB_CYCLE, chrome.tab_style))}
              className="self-start rounded border border-border px-2 py-0.5 text-[10px] hover:bg-muted transition-colors"
            >
              Tabs: <span className="font-mono font-semibold">{chrome.tab_style}</span>
            </button>
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span>L Dock ({chrome.left_dock_panels.length})</span>
              <span>Canvas / Document Pane</span>
              <span>R Dock ({chrome.right_dock_panels.length})</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          data-testid="wireframe-zone-statusbar"
          onClick={() => chromeLayoutService.setStatusBarPosition(nextOf(STATUS_CYCLE, chrome.status_bar_position), "desktop")}
          className="w-full rounded border border-border/70 bg-muted/30 hover:bg-muted/60 px-2.5 py-1 flex items-center justify-between text-[11px] transition-colors"
        >
          <span className="font-medium">StatusBar</span>
          <Badge variant="outline" className="sidra-text-2xs font-mono">{chrome.status_bar_position}</Badge>
        </button>
      </div>
    </div>
  );
}
