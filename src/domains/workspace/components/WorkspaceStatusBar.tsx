/** Composable Status Bar driven by `StatusBarRegistry` and `appearance.chrome` (ADR-0021). */

import { useMemo } from 'react';
import { Cloud, CloudOff, Loader2, Check, AlertCircle, CheckCircle2, Layers, HardDrive, Database } from 'lucide-react';
import { useNodeStore, useVaultStore, useOfflineStore, useUIStore } from '@/global/stores';
import { getVaultManager } from '@/domains/vault/shared/api/VaultManagerSingleton';
import { useStatusNoticeStore } from '@/global/stores/useStatusNoticeStore';
import { useGraphInteractionStore } from '@/domains/graph/shared/stores/useGraphInteractionStore';
import { useWorkspaceStore } from '@/domains/workspace/shared/stores/useWorkspaceStore';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { openCanvasView, openExplorerView } from '@/domains/workspace/shared/api/graphCanvasCommands';
import { Popover, PopoverContent, PopoverTrigger } from '@/global/ui/popover';
import {
  statusBarRegistry,
  useChromeRegistryVersion,
  type RegisteredStatusBarWidgetDescriptor,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { ChromeSurfaceSlot } from '@/domains/workspace/components/ChromeSurfaceErrorBoundary';
import { useIsMobile } from '@/global/hooks/useMobile';
import { useMobileKeyboardCompact } from '@/global/hooks/useVisualViewport';
import { useTranslation } from '@/global/i18n';
import { countWords } from '@/domains/editor/shared/utils/frontmatterField';
import { cn } from '@/global/utils';

const statusIcon = {
  idle: Cloud,
  saving: Loader2,
  saved: Check,
  error: AlertCircle,
} as const;

export function StatusBar() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const hideChromeForMobileIme = useMobileKeyboardCompact();
  const config = useSidraConfigStore((s) => s.config);
  useChromeRegistryVersion();

  const saveStatus = useVaultStore((s) => s.saveStatus);
  const currentVaultId = useVaultStore((s) => s.currentVaultId);
  const activeVault = currentVaultId ? getVaultManager().getVault(currentVaultId) : null;
  const isDiskVault = Boolean(
    activeVault?.location === 'folder' && activeVault?.persistenceService?.isOpen(),
  );
  const storageMode = isDiskVault ? 'disk' : 'indexeddb';
  const activeLeaf = useWorkspaceStore((s) => s.getActiveLeaf());
  const activeNodeId = activeLeaf?.view.nodeId ?? null;
  const activeNodeContent = useNodeStore((s) =>
    activeNodeId ? (s.nodes.find((n) => n.id === activeNodeId)?.content ?? null) : null,
  );
  const isOnline = useOfflineStore((s) => s.isOnline);
  const notice = useStatusNoticeStore((s) => s.notice);
  const hasUnpublishedChanges = useUIStore((s) => s.hasUnpublishedChanges);
  const unpublishedVersionNumber = useUIStore((s) => s.unpublishedVersionNumber);

  const isTimeLapseActive = useGraphInteractionStore((s) => s.isTimeLapseActive);
  const timeLapseStep = useGraphInteractionStore((s) => s.timeLapseStep);
  const timeLapseTotal = useGraphInteractionStore((s) => s.timeLapseTotal);

  const position = isMobile
    ? config.appearance.chrome.mobile.status_bar_position
    : config.appearance.chrome.desktop.status_bar_position;

  const words = useMemo(
    () => (activeNodeContent ? countWords(activeNodeContent) : 0),
    [activeNodeContent],
  );

  if (position === 'hidden' || (hideChromeForMobileIme && position !== 'top')) return null;

  const statusLabel: Record<string, string> = {
    idle: t('statusbar.idle'),
    saving: t('statusbar.saving'),
    saved: t('statusbar.saved'),
    error: t('statusbar.error'),
  };

  const StatusIcon = statusIcon[saveStatus] ?? Cloud;
  const progressPercent = timeLapseTotal > 0 ? Math.round((timeLapseStep / timeLapseTotal) * 100) : 0;

  const renderWidget = (widget: RegisteredStatusBarWidgetDescriptor) => {
    if (widget.id === 'notice-timelapse') {
      if (isTimeLapseActive) {
        return (
          <div key={widget.id} data-statusbar-widget="notice-timelapse" className="relative flex items-center gap-2 text-foreground font-medium truncate pr-4">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping motion-reduce:animate-none rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            <span className="truncate">Evolusi Catatan: {timeLapseStep} / {timeLapseTotal}</span>
            <div className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-secondary">
              <div className="h-full bg-primary transition-all duration-150" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        );
      }
      if (notice) {
        return (
          <div key={widget.id} data-statusbar-widget="notice-timelapse" className="relative flex items-center gap-1.5 text-foreground font-medium truncate pr-4">
            <CheckCircle2 className="w-3 h-3 text-primary shrink-0" />
            <span className="truncate">{notice}</span>
          </div>
        );
      }
      return null;
    }

    if (widget.id === 'word-count') {
      if (activeNodeContent === null || isTimeLapseActive || notice) return null;
      return (
        <span key={widget.id} data-statusbar-widget="word-count" className="text-muted-foreground truncate">
          {t('statusbar.words', { count: words })}
        </span>
      );
    }

    if (widget.id === 'active-mode-preset') {
      const vaultMode = config.mode.primary_mode === 'academy' ? 'study' : config.mode.primary_mode;
      const activeExplorerView = activeLeaf?.view.explorerState?.activeView;
      const explorerChoices = ['table', 'cards', 'tree'] as const;

      return (
        <Popover key={widget.id}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-statusbar-widget="active-mode-preset"
              data-testid="active-workspace-mode-trigger"
              title="Mode Workspace Aktif & Quick View Switcher (simpan state volatil tab di .sidra/workspace-state.json)"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono sidra-text-2xs uppercase tracking-wide text-muted-foreground hover:bg-accent/60 hover:text-foreground transition-colors"
            >
              <Layers className="w-3 h-3 text-primary" />
              <span>{vaultMode}</span>
              {activeExplorerView && <span className="text-primary font-semibold">({activeExplorerView})</span>}
            </button>
          </PopoverTrigger>
          <PopoverContent align="center" side="top" className="w-64 p-2.5 space-y-2">
            <div>
              <p className="text-xs font-semibold text-foreground">Workspace Mode & Quick View</p>
              <p className="sidra-text-2xs text-muted-foreground">
                Mode vault aktif: <code className="font-mono">{vaultMode}</code>. Pilihan tampilan tab tersimpan volatil di <code className="font-mono">workspace-state.json</code>.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                data-statusbar-quick-view="canvas"
                onClick={() => openCanvasView('graph')}
                className="rounded-md border border-border bg-background hover:bg-muted px-2 py-1 sidra-text-2xs font-medium text-left text-foreground transition-colors"
              >
                Canvas View
              </button>
              {explorerChoices.map((viewKind) => (
                <button
                  key={viewKind}
                  type="button"
                  data-statusbar-quick-view={viewKind}
                  onClick={() => {
                    if (activeLeaf && (activeLeaf.view.type === 'explorer' || activeLeaf.view.type === 'deep-explorer')) {
                      useWorkspaceStore.getState().patchLeafExplorerState(activeLeaf.id, { activeView: viewKind });
                    } else {
                      openExplorerView(viewKind);
                    }
                  }}
                  className={cn(
                    'rounded-md border px-2 py-1 sidra-text-2xs font-medium capitalize text-left transition-colors',
                    activeExplorerView === viewKind
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border bg-background hover:bg-muted text-foreground',
                  )}
                >
                  Explorer: {viewKind}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      );
    }

    if (widget.id === 'save-status') {
      const StorageIcon = isDiskVault ? HardDrive : Database;
      const storageLabel = isDiskVault
        ? t('statusbar.storageDisk')
        : t('statusbar.storageBrowser');
      const storageTitle = isDiskVault
        ? t('statusbar.storageDiskTitle')
        : t('statusbar.storageBrowserTitle');

      return (
        <span key={widget.id} data-statusbar-widget="save-status" className="flex items-center gap-2">
          <span className="flex items-center gap-1">
            <StatusIcon className={saveStatus === 'saving' ? 'w-3 h-3 animate-spin' : 'w-3 h-3'} />
            {statusLabel[saveStatus] ?? saveStatus}
          </span>
          <span
            data-testid="statusbar-storage-mode"
            data-storage-mode={storageMode}
            title={storageTitle}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 bg-muted/60 text-muted-foreground sidra-text-2xs"
          >
            <StorageIcon className="w-2.5 h-2.5" />
            <span className="hidden sm:inline">{storageLabel}</span>
          </span>
        </span>
      );
    }

    if (widget.id === 'network-status') {
      return (
        <span key={widget.id} data-statusbar-widget="network-status" className="flex items-center gap-1">
          {isOnline ? <Cloud className="w-3 h-3" /> : <CloudOff className="w-3 h-3" />}
          {isOnline ? t('statusbar.online') : t('statusbar.offline')}
        </span>
      );
    }

    return widget.render ? (
      <ChromeSurfaceSlot
        key={widget.id}
        surface="statusbar"
        itemId={widget.id}
        render={() => <span data-statusbar-widget={widget.id}>{widget.render!()}</span>}
      />
    ) : null;
  };

  const leftWidgets = statusBarRegistry.getVisibleWidgetsByZone('left', config);
  const centerWidgets = statusBarRegistry.getVisibleWidgetsByZone('center', config);
  const rightWidgets = statusBarRegistry.getVisibleWidgetsByZone('right', config);

  return (
    <div
      data-statusbar-position={position}
      className={cn(
        'relative h-6 shrink-0 flex items-center justify-between px-3 bg-muted/30 sidra-text-xs text-muted-foreground select-none overflow-hidden',
        position === 'top' && 'border-b border-border',
        position === 'bottom' && 'border-t border-border',
        position === 'floating' && 'fixed bottom-3 right-3 z-30 rounded-full border border-border bg-card/95 backdrop-blur-md shadow-lg px-4 gap-4 max-w-[92vw]',
      )}
    >
      <div data-statusbar-zone="left" className="flex items-center gap-2 min-w-0 max-w-[45vw] overflow-hidden">
        {leftWidgets.map(renderWidget)}
      </div>
      <div data-statusbar-zone="center" className="flex items-center gap-2 shrink-0">
        {centerWidgets.map(renderWidget)}
      </div>
      <div data-statusbar-zone="right" className="flex items-center gap-3 shrink-0 pl-2">
        {hasUnpublishedChanges && (
          <button
            type="button"
            data-testid="statusbar-unpublished-changes"
            onClick={() => useUIStore.getState().openShareDrawer({ tab: "publish" })}
            className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/15 px-2 py-0.5 text-[10px] font-medium text-warning hover:bg-warning/25 transition-colors whitespace-nowrap"
          >
            Unpublished changes
            {unpublishedVersionNumber ? ` (v${unpublishedVersionNumber})` : ""}
          </button>
        )}
        {rightWidgets.map(renderWidget)}
      </div>
    </div>
  );
}

export { StatusBar as WorkspaceStatusBar };
