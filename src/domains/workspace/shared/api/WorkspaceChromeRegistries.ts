/**
 * 6 Dynamic UI Registries for Composable Workspace Chrome (ADR-0021, `workspace-chrome.md` AC-1..AC-6).
 * Every registration returns an auto-disposal `() => void` cleanup function and notifies subscribers.
 */

import { useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import { lazyWithRetry } from '@/global/utils/lazyWithRetry';
import type { EffectiveRuntimeConfig } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import type { WorkspaceLeaf } from '@/domains/workspace/shared/utils/workspace.types';

export type LeafViewProps = { leaf: WorkspaceLeaf; isActive?: boolean };

export interface RegisteredViewDescriptor {
  type: string;
  displayText: string;
  Component: ComponentType<LeafViewProps>;
  core?: boolean;
}

export interface RegisteredDockPanelDescriptor {
  id: string;
  title: string;
  defaultSide: 'left' | 'right';
  icon?: ReactNode;
  core?: boolean;
  render?: () => ReactNode;
}

export interface RegisteredRibbonItemDescriptor {
  id: string;
  label: string;
  title?: string;
  zone: 'top' | 'bottom';
  kind: 'dock' | 'command' | 'custom';
  panelId?: string;
  icon?: ReactNode;
  core?: boolean;
  onClick?: () => void;
}

export interface RegisteredTopBarSlotDescriptor {
  id: string;
  zone: 'left' | 'center' | 'right';
  label: string;
  order: number;
  core?: boolean;
  render?: () => ReactNode;
}

export interface RegisteredPaneActionDescriptor {
  id: string;
  label: string;
  title: string;
  order: number;
  core?: boolean;
  render?: (ctx: { groupId: string }) => ReactNode;
}

export interface RegisteredStatusBarWidgetDescriptor {
  id: string;
  zone: 'left' | 'center' | 'right';
  label: string;
  order: number;
  core?: boolean;
  render?: () => ReactNode;
}

let registryVersion = 0;
const registryListeners = new Set<() => void>();

function notifyRegistryChanged(): void {
  registryVersion += 1;
  for (const listener of registryListeners) {
    listener();
  }
}

export function subscribeChromeRegistries(listener: () => void): () => void {
  registryListeners.add(listener);
  return () => registryListeners.delete(listener);
}

export function getChromeRegistrySnapshot(): number {
  return registryVersion;
}

export function useChromeRegistryVersion(): number {
  return useSyncExternalStore(subscribeChromeRegistries, getChromeRegistrySnapshot, getChromeRegistrySnapshot);
}

/* ---------------------------- 1. ViewRegistry ---------------------------- */

const LazyWorkspaceGraphLeaf = lazyWithRetry(
  () => import('@/domains/workspace/components/WorkspaceGraphLeaf'),
  { name: 'WorkspaceGraphLeaf', autoReloadOnChunkError: false },
);

const LazyWorkspaceDeepExplorerLeaf = lazyWithRetry(
  () => import('@/domains/workspace/components/WorkspaceDeepExplorerLeaf'),
  { name: 'WorkspaceDeepExplorerLeaf', autoReloadOnChunkError: false },
);

class ViewRegistryImpl {
  private views = new Map<string, RegisteredViewDescriptor>([
    [
      'markdown',
      {
        type: 'markdown',
        displayText: 'Markdown',
        Component: lazyWithRetry(() => import('@/domains/workspace/components/WorkspaceMarkdownLeaf'), {
          name: 'WorkspaceMarkdownLeaf',
          autoReloadOnChunkError: false,
        }),
        core: true,
      },
    ],
    [
      'canvas',
      {
        type: 'canvas',
        displayText: 'Canvas',
        Component: LazyWorkspaceGraphLeaf,
        core: true,
      },
    ],
    [
      'explorer',
      {
        type: 'explorer',
        displayText: 'Explorer',
        Component: LazyWorkspaceDeepExplorerLeaf,
        core: true,
      },
    ],
    [
      'graph',
      {
        type: 'graph',
        displayText: 'Canvas',
        Component: LazyWorkspaceGraphLeaf,
        core: true,
      },
    ],
    [
      'deep-explorer',
      {
        type: 'deep-explorer',
        displayText: 'Explorer',
        Component: LazyWorkspaceDeepExplorerLeaf,
        core: true,
      },
    ],
    [
      'backlinks',
      {
        type: 'backlinks',
        displayText: 'Backlinks',
        Component: lazyWithRetry(() => import('@/domains/workspace/components/WorkspaceBacklinksLeaf'), {
          name: 'WorkspaceBacklinksLeaf',
          autoReloadOnChunkError: false,
        }),
        core: true,
      },
    ],
    [
      'settings',
      {
        type: 'settings',
        displayText: 'Settings',
        Component: lazyWithRetry(() => import('@/domains/workspace/components/WorkspaceSettingsLeaf'), {
          name: 'WorkspaceSettingsLeaf',
          autoReloadOnChunkError: false,
        }),
        core: true,
      },
    ],
    [
      'workspace-setup',
      {
        type: 'workspace-setup',
        displayText: 'Workspace Setup',
        Component: lazyWithRetry(() => import('@/domains/workspace/components/WorkspaceSetupLeaf'), {
          name: 'WorkspaceSetupLeaf',
          autoReloadOnChunkError: false,
        }),
        core: true,
      },
    ],
    [
      'empty',
      {
        type: 'empty',
        displayText: 'Empty',
        Component: lazyWithRetry(() => import('@/domains/workspace/components/WorkspaceEmptyLeaf'), {
          name: 'WorkspaceEmptyLeaf',
          autoReloadOnChunkError: false,
        }),
        core: true,
      },
    ],
  ]);

  registerView(descriptor: RegisteredViewDescriptor): () => void {
    this.views.set(descriptor.type, descriptor);
    notifyRegistryChanged();
    return () => {
      if (!descriptor.core) {
        this.views.delete(descriptor.type);
        notifyRegistryChanged();
      }
    };
  }

  getView(type: string): RegisteredViewDescriptor {
    return this.views.get(type) ?? this.views.get('empty')!;
  }

  hasView(type: string): boolean {
    return this.views.has(type);
  }

  listViews(): RegisteredViewDescriptor[] {
    return Array.from(this.views.values());
  }
}

/* ------------------------- 2. SidebarDockRegistry ------------------------ */

class SidebarDockRegistryImpl {
  private panels = new Map<string, RegisteredDockPanelDescriptor>([
    ['files', { id: 'files', title: 'File Explorer', defaultSide: 'left', core: true }],
    ['share', { id: 'share', title: 'Share & Publish', defaultSide: 'left', core: true }],
    ['vcs', { id: 'vcs', title: 'Version History', defaultSide: 'right', core: true }],
    ['backlinks', { id: 'backlinks', title: 'Backlinks', defaultSide: 'right', core: true }],
    ['outline', { id: 'outline', title: 'Document Outline', defaultSide: 'right', core: true }],
    ['settings', { id: 'settings', title: 'Settings', defaultSide: 'right', core: true }],
  ]);

  registerPanel(descriptor: RegisteredDockPanelDescriptor): () => void {
    this.panels.set(descriptor.id, descriptor);
    notifyRegistryChanged();
    return () => {
      if (!descriptor.core) {
        this.panels.delete(descriptor.id);
        notifyRegistryChanged();
      }
    };
  }

  getPanel(id: string): RegisteredDockPanelDescriptor | undefined {
    return this.panels.get(id);
  }

  listPanels(): RegisteredDockPanelDescriptor[] {
    return Array.from(this.panels.values());
  }

  getPanelsForSide(side: 'left' | 'right', config?: Pick<EffectiveRuntimeConfig, 'appearance'>): RegisteredDockPanelDescriptor[] {
    const leftIds = config?.appearance.chrome.desktop.left_dock_panels ?? ['files'];
    const rightIds = config?.appearance.chrome.desktop.right_dock_panels ?? ['vcs', 'backlinks', 'outline', 'settings'];
    const assignedIds = side === 'left' ? leftIds : rightIds;
    const assignedSet = new Set([...leftIds, ...rightIds]);

    const result: RegisteredDockPanelDescriptor[] = [];
    for (const id of assignedIds) {
      const panel = this.panels.get(id);
      if (panel) result.push(panel);
    }
    for (const panel of this.panels.values()) {
      if (!assignedSet.has(panel.id) && panel.defaultSide === side) {
        result.push(panel);
      }
    }
    return result;
  }

  getSideForPanel(panelId: string, config?: Pick<EffectiveRuntimeConfig, 'appearance'>): 'left' | 'right' {
    if (this.getPanelsForSide('left', config).some((p) => p.id === panelId)) {
      return 'left';
    }
    if (this.getPanelsForSide('right', config).some((p) => p.id === panelId)) {
      return 'right';
    }
    return this.panels.get(panelId)?.defaultSide ?? 'right';
  }
}

/* --------------------------- 3. RibbonRegistry --------------------------- */

class RibbonRegistryImpl {
  private items = new Map<string, RegisteredRibbonItemDescriptor>([
    ['files', { id: 'files', label: 'File Explorer', title: 'File Explorer', zone: 'top', kind: 'dock', panelId: 'files', core: true }],
        ['share', { id: 'share', title: 'Share & Publish', defaultSide: 'left', core: true }],
    ['vcs', { id: 'vcs', label: 'Version History', title: 'Version History', zone: 'top', kind: 'dock', panelId: 'vcs', core: true }],
    ['canvas', { id: 'canvas', label: 'Open Canvas View', title: 'Open Canvas View (Free-Force & Deterministic Solvers)', zone: 'top', kind: 'command', core: true }],
    ['explorer', { id: 'explorer', label: 'Open Explorer Views', title: 'Open Explorer Views (Table · Cards · Tree)', zone: 'top', kind: 'command', core: true }],
    ['settings', { id: 'settings', label: 'Settings', title: 'Settings', zone: 'bottom', kind: 'dock', panelId: 'settings', core: true }],
  ]);

  registerItem(descriptor: RegisteredRibbonItemDescriptor): () => void {
    this.items.set(descriptor.id, descriptor);
    notifyRegistryChanged();
    return () => {
      if (!descriptor.core) {
        this.items.delete(descriptor.id);
        notifyRegistryChanged();
      }
    };
  }

  listAllItems(): RegisteredRibbonItemDescriptor[] {
    return Array.from(this.items.values());
  }

  getVisibleOrderedItems(config?: Pick<EffectiveRuntimeConfig, 'appearance'>): RegisteredRibbonItemDescriptor[] {
    const rawOrder = config?.appearance.chrome.desktop.ribbon_order ?? [
      'files',
      'vcs',
      'canvas',
      'explorer',
      'settings',
    ];
    const order = Array.from(
      new Set(
        rawOrder.map((id) => {
          if (id === 'graph' || id === 'mindmap') return 'canvas';
          if (id === 'deep-explorer') return 'explorer';
          return id;
        }),
      ),
    );
    const hidden = new Set(config?.appearance.chrome.desktop.ribbon_hidden ?? []);
    const orderedIds = [...order, ...Array.from(this.items.keys()).filter((id) => !order.includes(id))];

    const result: RegisteredRibbonItemDescriptor[] = [];
    for (const id of orderedIds) {
      if (hidden.has(id)) continue;
      const item = this.items.get(id);
      if (item) result.push(item);
    }
    return result;
  }
}

/* --------------------------- 4. TopBarRegistry --------------------------- */

class TopBarRegistryImpl {
  private items = new Map<string, RegisteredTopBarSlotDescriptor>([
    ['pillar-nav', { id: 'pillar-nav', zone: 'left', label: 'Navigasi 3 Pilar', order: 10, core: true }],
    ['brand-wordmark', { id: 'brand-wordmark', zone: 'center', label: 'Brand Wordmark', order: 10, core: true }],
    ['profile-menu', { id: 'profile-menu', zone: 'right', label: 'Menu Profil Pengguna', order: 10, core: true }],
  ]);

  registerSlotItem(descriptor: RegisteredTopBarSlotDescriptor): () => void {
    this.items.set(descriptor.id, descriptor);
    notifyRegistryChanged();
    return () => {
      if (!descriptor.core) {
        this.items.delete(descriptor.id);
        notifyRegistryChanged();
      }
    };
  }

  getSlotItems(zone: 'left' | 'center' | 'right'): RegisteredTopBarSlotDescriptor[] {
    return Array.from(this.items.values())
      .filter((i) => i.zone === zone)
      .sort((a, b) => a.order - b.order);
  }
}

/* ------------------------- 5. PaneChromeRegistry ------------------------- */

class PaneChromeRegistryImpl {
  private actions = new Map<string, RegisteredPaneActionDescriptor>([
    ['new-tab', { id: 'new-tab', label: 'New tab', title: 'New tab', order: 10, core: true }],
    ['split-horizontal', { id: 'split-horizontal', label: 'Split right', title: 'Split right', order: 20, core: true }],
    ['split-vertical', { id: 'split-vertical', label: 'Split down', title: 'Split down', order: 30, core: true }],
  ]);

  registerPaneAction(descriptor: RegisteredPaneActionDescriptor): () => void {
    this.actions.set(descriptor.id, descriptor);
    notifyRegistryChanged();
    return () => {
      if (!descriptor.core) {
        this.actions.delete(descriptor.id);
        notifyRegistryChanged();
      }
    };
  }

  listPaneActions(): RegisteredPaneActionDescriptor[] {
    return Array.from(this.actions.values()).sort((a, b) => a.order - b.order);
  }
}

/* -------------------------- 6. StatusBarRegistry ------------------------- */

class StatusBarRegistryImpl {
  private widgets = new Map<string, RegisteredStatusBarWidgetDescriptor>([
    ['notice-timelapse', { id: 'notice-timelapse', zone: 'left', label: 'Notices & Time-Lapse', order: 10, core: true }],
    ['word-count', { id: 'word-count', zone: 'left', label: 'Word Count', order: 20, core: true }],
    ['active-mode-preset', { id: 'active-mode-preset', zone: 'center', label: 'Active Workspace Mode', order: 10, core: true }],
    ['save-status', { id: 'save-status', zone: 'right', label: 'Save Status', order: 10, core: true }],
    ['network-status', { id: 'network-status', zone: 'right', label: 'Network Status', order: 20, core: true }],
  ]);

  registerWidget(descriptor: RegisteredStatusBarWidgetDescriptor): () => void {
    this.widgets.set(descriptor.id, descriptor);
    notifyRegistryChanged();
    return () => {
      if (!descriptor.core) {
        this.widgets.delete(descriptor.id);
        notifyRegistryChanged();
      }
    };
  }

  listAllWidgets(): RegisteredStatusBarWidgetDescriptor[] {
    return Array.from(this.widgets.values()).sort((a, b) => a.order - b.order);
  }

  getVisibleWidgetsByZone(
    zone: 'left' | 'center' | 'right',
    config?: Pick<EffectiveRuntimeConfig, 'appearance'>,
  ): RegisteredStatusBarWidgetDescriptor[] {
    const order = config?.appearance.chrome.desktop.status_bar_order ?? [
      'notice-timelapse', 'word-count', 'active-mode-preset', 'save-status', 'network-status',
    ];
    const hidden = new Set(config?.appearance.chrome.desktop.status_bar_hidden ?? []);
    const orderedIds = [...order, ...Array.from(this.widgets.keys()).filter((id) => !order.includes(id))];

    const result: RegisteredStatusBarWidgetDescriptor[] = [];
    for (const id of orderedIds) {
      if (hidden.has(id)) continue;
      const widget = this.widgets.get(id);
      if (widget && widget.zone === zone) result.push(widget);
    }
    return result;
  }
}

export const viewRegistry = new ViewRegistryImpl();
export const sidebarDockRegistry = new SidebarDockRegistryImpl();
export const ribbonRegistry = new RibbonRegistryImpl();
export const topBarRegistry = new TopBarRegistryImpl();
export const paneChromeRegistry = new PaneChromeRegistryImpl();
export const statusBarRegistry = new StatusBarRegistryImpl();
