import { cn } from '@/global/utils';
import { Button } from '@/global/ui/button';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import {
  ribbonRegistry,
  useChromeRegistryVersion,
  type RegisteredRibbonItemDescriptor,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import type { RibbonPosition } from '@/domains/workspace/shared/api/ChromeLayoutService';
import { Share2, Compass, FolderTree, History, Network, PanelLeft, Settings2, Workflow } from 'lucide-react';

export type RibbonTool = 'files' | 'vcs' | 'settings' | 'backlinks' | 'outline' | (string & {});

interface IconRibbonProps {
  activeTool: RibbonTool | null;
  activeRightTool?: RibbonTool | null;
  rightSidebarOpen?: boolean;
  position?: RibbonPosition;
  onToolSelect: (tool: RibbonTool) => void;
  onOpenCanvas?: () => void;
  onOpenExplorer?: () => void;
  onOpenGraph?: () => void;
  onOpenMindmap?: () => void;
  onOpenDeepExplorer?: () => void;
  className?: string;
}

const CORE_RIBBON_ICONS: Record<string, JSX.Element> = {
  files: <FolderTree className="w-3.5 h-3.5" />,
  share: <Share2 className="w-3.5 h-3.5" />,
  vcs: <History className="w-3.5 h-3.5" />,
  canvas: <Network className="w-3.5 h-3.5" />,
  explorer: <Compass className="w-3.5 h-3.5" />,
  graph: <Network className="w-3.5 h-3.5" />,
  mindmap: <Workflow className="w-3.5 h-3.5" />,
  'deep-explorer': <Compass className="w-3.5 h-3.5" />,
  settings: <Settings2 className="w-3.5 h-3.5" />,
};

export function IconRibbon({
  activeTool,
  activeRightTool = null,
  rightSidebarOpen = false,
  position: explicitPosition,
  onToolSelect,
  onOpenCanvas,
  onOpenExplorer,
  onOpenGraph,
  onOpenMindmap,
  onOpenDeepExplorer,
  className,
}: IconRibbonProps) {
  const config = useSidraConfigStore((s) => s.config);
  useChromeRegistryVersion();

  const position = explicitPosition ?? config.appearance.chrome.desktop.ribbon_position;
  if (position === 'hidden') return null;

  const isHorizontal = position === 'top' || position === 'bottom';
  const items = ribbonRegistry.getVisibleOrderedItems(config);
  const topItems = items.filter((item) => item.zone === 'top');
  const bottomItems = items.filter((item) => item.zone === 'bottom');

  const isDockActive = (item: RegisteredRibbonItemDescriptor): boolean => {
    if (item.kind !== 'dock' || !item.panelId) return false;
    if (item.panelId === activeTool) return true;
    return rightSidebarOpen && activeRightTool === item.panelId;
  };

  const handleClick = (item: RegisteredRibbonItemDescriptor) => {
    if (item.onClick) {
      item.onClick();
      return;
    }
    if (item.kind === 'dock' && item.panelId) {
      onToolSelect(item.panelId);
      return;
    }
    if (item.id === 'canvas' || item.id === 'graph') (onOpenCanvas ?? onOpenGraph)?.();
    else if (item.id === 'mindmap') (onOpenMindmap ?? onOpenCanvas ?? onOpenGraph)?.();
    else if (item.id === 'explorer' || item.id === 'deep-explorer') (onOpenExplorer ?? onOpenDeepExplorer)?.();
  };

  const renderButton = (item: RegisteredRibbonItemDescriptor) => {
    const active = isDockActive(item);
    return (
      <Button
        key={item.id}
        type="button"
        variant="ghost"
        size="icon"
        data-ribbon-item-id={item.id}
        onClick={() => handleClick(item)}
        className={cn(
          'w-7 h-7 flex items-center justify-center rounded-md transition-all duration-150',
          'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground text-muted-foreground',
          'focus-visible:ring-1 focus-visible:ring-ring',
          active && 'bg-sidebar-accent text-primary font-medium shadow-xs',
        )}
        aria-label={item.label}
        aria-pressed={item.kind === 'dock' ? active : undefined}
        title={item.title ?? item.label}
      >
        {item.icon ?? CORE_RIBBON_ICONS[item.id] ?? <PanelLeft className="w-3.5 h-3.5" />}
      </Button>
    );
  };

  const borderClass =
    position === 'right'
      ? 'border-l border-sidebar-border'
      : position === 'top'
        ? 'border-b border-sidebar-border'
        : position === 'bottom'
          ? 'border-t border-sidebar-border'
          : 'border-r border-sidebar-border';

  return (
    <div
      data-ribbon-position={position}
      className={cn(
        'bg-sidebar/80 backdrop-blur-sm flex items-center shrink-0 select-none',
        isHorizontal ? 'w-full h-9 flex-row px-2 gap-1.5' : 'w-9 h-full flex-col py-2',
        borderClass,
        className,
      )}
    >
      <div className={cn('flex items-center gap-1.5', isHorizontal ? 'flex-row' : 'flex-col w-full px-1')}>
        {topItems.map(renderButton)}
      </div>

      <div className="flex-1" />

      <div className={cn('flex items-center gap-1.5', isHorizontal ? 'flex-row' : 'flex-col w-full px-1')}>
        {bottomItems.map(renderButton)}
      </div>
    </div>
  );
}

export { IconRibbon as WorkspaceIconRibbon };
