import {
  Check,
  Compass,
  LayoutGrid,
  Maximize2,
  PanelTop,
  PanelTopClose,
  RotateCcw,
  Settings2,
  Sparkles,
  User,
} from "lucide-react";
import { INTERFACE_PROFILE_IDS } from "@/domains/settings/shared/utils/interfaceProfilePresets";
import {
  STATUSBAR_LAYOUT_WIDGETS,
  useWorkspaceLayoutPopoverController,
} from "@/domains/workspace/shared/hooks/useWorkspaceLayoutPopoverController";
import { HelpHint } from "@/global/components/HelpHint";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { Separator } from "@/global/ui/separator";
import { cn } from "@/global/utils";
import type { TopBarMode } from "@/domains/workspace/shared/api/ChromeLayoutService";

export interface WorkspaceLayoutPopoverProps {
  compact?: boolean;
  showQuickNav?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const DISPLAY_OPTIONS: ReadonlyArray<{
  mode: Extract<TopBarMode, "full" | "compact" | "auto-hide">;
  title: string;
  subtitle: string;
  icon: typeof PanelTop;
}> = [
  { mode: "full", title: "Always Show Topbar", subtitle: "Tabs & Commands", icon: PanelTop },
  { mode: "compact", title: "Show Tabs Only", subtitle: "Save Vertical Space", icon: PanelTopClose },
  { mode: "auto-hide", title: "Auto-hide Topbar", subtitle: "Full Canvas Focus", icon: Maximize2 },
];

export function WorkspaceLayoutPopover({
  compact = false,
  showQuickNav = false,
  open: controlledOpen,
  onOpenChange,
}: WorkspaceLayoutPopoverProps) {
  const c = useWorkspaceLayoutPopoverController({ controlledOpen, onOpenChange });
  const activeProfileLabel = c.t(`profiles.${c.interfaceProfile}` as const);
  const TriggerIcon =
    c.normalizedTopbarMode === "auto-hide"
      ? Maximize2
      : c.normalizedTopbarMode === "compact"
        ? PanelTopClose
        : LayoutGrid;

  return (
    <Popover open={c.open} onOpenChange={c.setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-testid="workspace-layout-trigger"
          aria-label={c.t("layout.popoverAria")}
          title={c.t("layout.popoverTitle")}
          className={cn(
            "shrink-0 text-muted-foreground hover:text-foreground transition-colors",
            compact
              ? "h-7 w-7 rounded-md"
              : "h-8 w-8 rounded-full border border-border/70 bg-elevated/75 hover:bg-elevated",
            c.open && "bg-primary/12 text-primary border-primary/40",
          )}
        >
          <TriggerIcon className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        data-testid="workspace-layout-popover"
        className="w-80 max-w-[calc(100vw-1rem)] p-2.5 space-y-2.5 z-50"
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="sidra-text-xs font-semibold text-foreground truncate">
              {c.t("layout.popoverTitle")}
            </span>
            <HelpHint topic="interface-profile" />
          </div>
          <Badge
            variant={c.interfaceProfile === "custom" ? "default" : "outline"}
            data-testid="layout-profile-badge"
            data-interface-profile={c.interfaceProfile}
            className="sidra-text-2xs shrink-0 capitalize"
          >
            {activeProfileLabel}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {INTERFACE_PROFILE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              data-surface-profile-preset={id}
              aria-pressed={c.interfaceProfile === id}
              onClick={() => c.setInterfaceProfile(id)}
              className={cn(
                "rounded-md border px-2 py-1 sidra-text-2xs font-medium capitalize transition-colors",
                c.interfaceProfile === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-muted text-foreground",
              )}
            >
              {c.t(`profiles.${id}` as const)}
            </button>
          ))}
        </div>

        {c.interfaceProfile === "custom" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="layout-reset-balanced"
            onClick={() => c.setInterfaceProfile("balanced")}
            className="w-full h-7 sidra-text-2xs gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            {c.t("surface.resetBalanced")}
          </Button>
        )}

        <Separator />

        <div className="space-y-1">
          {DISPLAY_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = c.normalizedTopbarMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                data-topbar-display-option={opt.mode}
                aria-pressed={active}
                onClick={() => c.setTopBarMode(opt.mode)}
                className={cn(
                  "w-full text-left rounded-md px-2 py-1.5 flex items-center justify-between gap-2 transition-colors",
                  active ? "bg-primary/12 text-primary ring-1 ring-primary/30" : "hover:bg-muted/70 text-foreground",
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="sidra-text-xs font-medium leading-tight truncate">{opt.title}</p>
                    <p className="sidra-text-2xs text-muted-foreground truncate">{opt.subtitle}</p>
                  </div>
                </div>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="layout-toggle-ribbon"
            onClick={c.toggleRibbon}
            className="flex items-center justify-between rounded-md border border-border bg-background hover:bg-muted px-2 py-1 sidra-text-2xs"
          >
            <span>Ribbon</span>
            <span className="font-mono text-primary">{c.ribbonVisible ? c.ribbonPosition : "off"}</span>
          </button>
          <button
            type="button"
            data-testid="layout-toggle-statusbar"
            onClick={c.toggleStatusBar}
            className="flex items-center justify-between rounded-md border border-border bg-background hover:bg-muted px-2 py-1 sidra-text-2xs"
          >
            <span>StatusBar</span>
            <span className="font-mono text-primary">{c.statusBarVisible ? c.statusBarPosition : "off"}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {STATUSBAR_LAYOUT_WIDGETS.map((w) => {
            const visible = !c.statusBarHidden.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                data-testid={`layout-statusbar-widget-${w.id}`}
                aria-pressed={visible}
                onClick={() => c.toggleStatusBarWidget(w.id)}
                className={cn(
                  "flex items-center justify-between rounded border px-2 py-1 text-[11px] transition-colors",
                  visible ? "border-border bg-background text-foreground" : "border-border/50 bg-muted/30 text-muted-foreground",
                )}
              >
                <span className="truncate">{w.label}</span>
                <span className={cn("font-mono", visible ? "text-primary" : "text-muted-foreground")}>
                  {visible ? "On" : "Off"}
                </span>
              </button>
            );
          })}
        </div>

        {showQuickNav && (
          <>
            <Separator />
            <div className="grid grid-cols-3 gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={c.goExplore} className="h-7 px-1.5 sidra-text-2xs gap-1">
                <Compass className="h-3 w-3" /> Explore
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={c.goProfile} className="h-7 px-1.5 sidra-text-2xs gap-1">
                <User className="h-3 w-3" /> Profile
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={c.openWorkspaceSetup} className="h-7 px-1.5 sidra-text-2xs gap-1">
                <Sparkles className="h-3 w-3" /> Setup
              </Button>
            </div>
          </>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="layout-open-settings"
          onClick={c.openLayoutSettings}
          className="w-full h-7 sidra-text-2xs gap-1.5"
        >
          <Settings2 className="h-3 w-3" />
          {c.t("layout.allLayoutSettings")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
