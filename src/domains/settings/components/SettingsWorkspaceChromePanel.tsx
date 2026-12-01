/** Composable Workspace Chrome Customizer (`#workspace-chrome`, ADR-0021). */

import { useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Eye, EyeOff, LayoutGrid, Monitor, Smartphone } from 'lucide-react';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { Label } from '@/global/ui/label';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { ShellWireframePreview } from '@/domains/settings/components/ShellWireframePreview';
import {
  chromeLayoutService,
  type ChromeTargetDevice,
  type RibbonPosition,
  type StatusBarPosition,
  type TabBarPosition,
  type TabStyle,
  type TopBarMode,
} from '@/domains/workspace/shared/api/ChromeLayoutService';
import {
  ribbonRegistry,
  sidebarDockRegistry,
  statusBarRegistry,
  useChromeRegistryVersion,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';

const TOPBAR_MODES: Array<{ value: TopBarMode; label: string }> = [
  { value: 'full', label: 'Show Tabs & Commands' },
  { value: 'compact', label: 'Show Tabs Only' },
  { value: 'auto-hide', label: 'Auto-Hide (Layar Penuh)' },
  { value: 'hidden', label: 'Hidden' },
];

const RIBBON_POSITIONS: Array<{ value: RibbonPosition; label: string }> = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'hidden', label: 'Hidden' },
];

const TABBAR_POSITIONS: Array<{ value: TabBarPosition; label: string }> = [
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'adaptive', label: 'Adaptive' },
  { value: 'hidden', label: 'Hidden' },
];

const TAB_STYLES: Array<{ value: TabStyle; label: string }> = [
  { value: 'classic', label: 'Classic' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'pills', label: 'Pills' },
  { value: 'stacked', label: 'Stacked (Sliding Panes)' },
];

const STATUSBAR_POSITIONS: Array<{ value: StatusBarPosition; label: string }> = [
  { value: 'bottom', label: 'Bottom' },
  { value: 'top', label: 'Top' },
  { value: 'floating', label: 'Floating' },
  { value: 'hidden', label: 'Hidden' },
];

function OptionButtonGroup<T extends string>({
  label,
  value,
  options,
  dataAttr,
  onSelect,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  dataAttr: string;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="sidra-text-xs font-medium text-foreground">{label}</Label>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            size="sm"
            variant={value === opt.value ? 'default' : 'outline'}
            aria-pressed={value === opt.value}
            className="h-7 px-2.5 sidra-text-xs"
            onClick={() => onSelect(opt.value)}
            {...{ [dataAttr]: opt.value }}
          >
            {opt.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

interface OrderToggleEntry {
  id: string;
  label: string;
  meta?: string;
  hidden: boolean;
}

function ChromeOrderToggleList({
  title,
  items,
  upAttr,
  downAttr,
  toggleAttr,
  onReorder,
  onToggle,
}: {
  title: string;
  items: OrderToggleEntry[];
  upAttr: string;
  downAttr: string;
  toggleAttr: string;
  onReorder: (id: string, dir: 'up' | 'down') => void;
  onToggle: (id: string, nextVisible: boolean) => void;
}) {
  return (
    <div className="rounded-md border border-border/80 bg-background/60 p-3 space-y-2">
      <Label className="sidra-text-xs font-semibold">{title}</Label>
      <div className="space-y-1">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-1 rounded border border-border/60 bg-muted/20 px-2 py-1">
            <span className="sidra-text-xs truncate">
              {item.label}
              {item.meta ? <span className="text-muted-foreground"> ({item.meta})</span> : null}
            </span>
            <div className="flex items-center gap-0.5 shrink-0">
              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" {...{ [upAttr]: item.id }} aria-label={`Move ${item.label} up`} onClick={() => onReorder(item.id, 'up')}>
                <ArrowUp className="h-3 w-3" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" {...{ [downAttr]: item.id }} aria-label={`Move ${item.label} down`} onClick={() => onReorder(item.id, 'down')}>
                <ArrowDown className="h-3 w-3" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" {...{ [toggleAttr]: item.id }} aria-label={item.hidden ? `Show ${item.label}` : `Hide ${item.label}`} onClick={() => onToggle(item.id, item.hidden)}>
                {item.hidden ? <EyeOff className="h-3 w-3 text-muted-foreground" /> : <Eye className="h-3 w-3 text-primary" />}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function sortByOrder<T extends { id: string }>(items: T[], order: string[]): T[] {
  return [
    ...order.map((id) => items.find((item) => item.id === id)).filter((x): x is T => Boolean(x)),
    ...items.filter((item) => !order.includes(item.id)),
  ];
}

export function SettingsWorkspaceChromePanel() {
  const [target, setTarget] = useState<ChromeTargetDevice>('desktop');
  const config = useSidraConfigStore((s) => s.config);
  const interfaceProfile = useUserPreferencesStore((s) => s.preferences.interfaceProfile);
  useChromeRegistryVersion();

  const desktopChrome = config.appearance.chrome.desktop;
  const activeDeviceChrome = config.appearance.chrome[target];
  const leftPanels = sidebarDockRegistry.getPanelsForSide('left', config);
  const rightPanels = sidebarDockRegistry.getPanelsForSide('right', config);

  const ribbonHidden = new Set(desktopChrome.ribbon_hidden);
  const ribbonEntries: OrderToggleEntry[] = sortByOrder(ribbonRegistry.listAllItems(), desktopChrome.ribbon_order).map((item) => ({
    id: item.id,
    label: item.label,
    hidden: ribbonHidden.has(item.id),
  }));

  const widgetHidden = new Set(desktopChrome.status_bar_hidden);
  const widgetEntries: OrderToggleEntry[] = sortByOrder(statusBarRegistry.listAllWidgets(), desktopChrome.status_bar_order).map((w) => ({
    id: w.id,
    label: w.label,
    meta: w.zone,
    hidden: widgetHidden.has(w.id),
  }));

  return (
    <section id="workspace-chrome" className="rounded-lg border border-border bg-card/50 p-4 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LayoutGrid className="h-4 w-4 text-primary" />
          <div>
            <h2 className="sidra-text-sm font-semibold text-foreground">Composable Workspace Chrome & UI Registries</h2>
            <p className="sidra-text-2xs text-muted-foreground">
              Ubah posisi TopBar, Ribbon, Dock Kiri/Kanan, Tab Strip (Sliding Panes), dan StatusBar per viewport.
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
          {(['desktop', 'mobile'] as const).map((dev) => (
            <Button key={dev} type="button" size="sm" variant={target === dev ? 'default' : 'ghost'} className="h-7 gap-1 px-2.5 sidra-text-xs" data-chrome-device-target={dev} onClick={() => setTarget(dev)}>
              {dev === 'desktop' ? <Monitor className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
              {dev === 'desktop' ? 'Desktop' : 'Mobile'}
            </Button>
          ))}
        </div>
      </div>

      <ShellWireframePreview chrome={desktopChrome} interfaceProfile={interfaceProfile} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <OptionButtonGroup label={`TopBar Mode (${target})`} value={activeDeviceChrome.topbar_mode} options={TOPBAR_MODES} dataAttr="data-topbar-mode-option" onSelect={(m) => chromeLayoutService.setTopBarMode(m, target)} />
        <OptionButtonGroup label={`Tab Bar Position (${target})`} value={activeDeviceChrome.tab_bar_position} options={TABBAR_POSITIONS} dataAttr="data-tabbar-pos-option" onSelect={(p) => chromeLayoutService.setTabBarPosition(p, target)} />
        <OptionButtonGroup label={`StatusBar Position (${target})`} value={activeDeviceChrome.status_bar_position} options={STATUSBAR_POSITIONS} dataAttr="data-statusbar-pos-option" onSelect={(p) => chromeLayoutService.setStatusBarPosition(p, target)} />
        <OptionButtonGroup label="Tab Strip & Workspace Style" value={desktopChrome.tab_style} options={TAB_STYLES} dataAttr="data-tab-style-option" onSelect={(s) => chromeLayoutService.setTabStyle(s)} />
      </div>

      <OptionButtonGroup label="Icon Ribbon Position" value={desktopChrome.ribbon_position} options={RIBBON_POSITIONS} dataAttr="data-ribbon-pos-option" onSelect={(p) => chromeLayoutService.setRibbonPosition(p)} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(['left', 'right'] as const).map((side) => {
          const panels = side === 'left' ? leftPanels : rightPanels;
          const otherSide = side === 'left' ? 'right' : 'left';
          return (
            <div key={side} className="rounded-md border border-border/80 bg-background/60 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="sidra-text-xs font-semibold capitalize">{side} Dock Panels</Label>
                <Badge variant="outline" className="sidra-text-2xs">{panels.length}</Badge>
              </div>
              <div className="space-y-1">
                {panels.map((panel) => (
                  <div key={panel.id} className="flex items-center justify-between gap-1 rounded border border-border/60 bg-muted/20 px-2 py-1">
                    <span className="sidra-text-xs truncate">{panel.title}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button type="button" variant="ghost" size="icon" className="h-6 w-6" data-reorder-dock-up={panel.id} aria-label={`Move ${panel.title} up`} onClick={() => chromeLayoutService.reorderDockPanel(side, panel.id, 'up')}>
                        <ArrowUp className="h-3 w-3" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="h-6 w-6" data-reorder-dock-down={panel.id} aria-label={`Move ${panel.title} down`} onClick={() => chromeLayoutService.reorderDockPanel(side, panel.id, 'down')}>
                        <ArrowDown className="h-3 w-3" />
                      </Button>
                      <Button type="button" variant="ghost" size="sm" className="h-6 px-1.5 sidra-text-2xs gap-1" data-move-dock-panel={panel.id} onClick={() => chromeLayoutService.moveDockPanel(panel.id, otherSide)}>
                        <ArrowLeftRight className="h-3 w-3" />
                        {otherSide === 'right' ? 'Right' : 'Left'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChromeOrderToggleList
          title="Ribbon Actions (Order & Visibility)"
          items={ribbonEntries}
          upAttr="data-reorder-ribbon-up"
          downAttr="data-reorder-ribbon-down"
          toggleAttr="data-toggle-ribbon-item"
          onReorder={(id, dir) => chromeLayoutService.reorderRibbonItem(id, dir)}
          onToggle={(id, visible) => chromeLayoutService.toggleRibbonItem(id, visible)}
        />
        <ChromeOrderToggleList
          title="StatusBar Widgets (3 Zones)"
          items={widgetEntries}
          upAttr="data-reorder-statusbar-up"
          downAttr="data-reorder-statusbar-down"
          toggleAttr="data-toggle-statusbar-widget"
          onReorder={(id, dir) => chromeLayoutService.reorderStatusBarWidget(id, dir)}
          onToggle={(id, visible) => chromeLayoutService.toggleStatusBarWidget(id, visible)}
        />
      </div>
    </section>
  );
}
