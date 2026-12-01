/**
 * UI Store - Manages volatile UI state across the workspace, persisted exclusively to
 * `.sidra/workspace-state.json` via `workspaceStateService` (zero split-brain `ui-storage`, ADR-0019).
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  workspaceStateService,
  type UIVolatileSnapshot,
} from '@/domains/workspace/shared/api/WorkspaceStateService';
import type {
  ActiveHistoryPreview,
  ShareDrawerScope,
  ShareDrawerTab,
  VcsHistoryScope,
} from '@/global/types/domainContracts';

export type ActiveTool = 'files' | 'vcs' | 'settings' | 'backlinks' | 'outline' | (string & {}) | null;
export type EditorViewMode = 'source' | 'preview' | 'split';
export type EditorLayoutMode = 'wide' | 'narrow';
export type { ShareDrawerTab, ShareDrawerScope, VcsHistoryScope, ActiveHistoryPreview };

function normalizeShareTab(tab?: ShareDrawerTab): 'share' | 'publish' {
  if (tab === 'publish') return 'publish';
  return 'share';
}

interface Tab {
  id: string;
  title: string;
  type: 'graph' | 'editor';
  nodeId?: string;
}

interface UIState {
  activeTool: ActiveTool;
  activeRightTool: ActiveTool;
  sidebarOpen: boolean;
  rightSidebarOpen: boolean;
  leftSidebarPinned: boolean;
  rightSidebarPinned: boolean;
  tabs: Tab[];
  activeTabId: string;
  editorViewMode: EditorViewMode;
  editorLayoutMode: EditorLayoutMode;
  expandedFolderIds: string[];
  shareDrawerOpen: boolean;
  shareDrawerTab: ShareDrawerTab;
  shareDrawerScope: ShareDrawerScope;
  shareDrawerNodeId: string | null;
  hasUnpublishedChanges: boolean;
  unpublishedVersionNumber: number | null;
  vcsHistoryScope: VcsHistoryScope;
  activeHistoryPreview: ActiveHistoryPreview | null;

  applyStateProjection: (ui: UIVolatileSnapshot) => void;
  setActiveTool: (tool: ActiveTool) => void;
  setActiveRightTool: (tool: ActiveTool) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setRightSidebarOpen: (open: boolean) => void;
  toggleRightSidebar: () => void;
  setLeftSidebarPinned: (pinned: boolean) => void;
  toggleLeftSidebarPin: () => void;
  setRightSidebarPinned: (pinned: boolean) => void;
  toggleRightSidebarPin: () => void;
  closeUnpinnedSidebars: () => void;
  openShareDrawer: (opts?: {
    tab?: ShareDrawerTab;
    scope?: ShareDrawerScope;
    nodeId?: string | null;
  }) => void;
  closeShareDrawer: () => void;
  setShareDrawerTab: (tab: ShareDrawerTab) => void;
  setShareDrawerScope: (scope: ShareDrawerScope) => void;
  setUnpublishedStatus: (hasChanges: boolean, versionNumber?: number | null) => void;
  setVcsHistoryScope: (scope: VcsHistoryScope) => void;
  openVersionHistory: (opts?: { scope?: VcsHistoryScope; side?: 'left' | 'right' }) => void;
  openHistoryPreview: (preview: ActiveHistoryPreview) => void;
  clearHistoryPreview: () => void;
  setExpandedFolderIds: (ids: string[]) => void;
  revealFolderPath: (
    folderId: string,
    nodes: Array<{ id: string; parentId: string | null }>,
  ) => void;
  setTabs: (tabs: Tab[]) => void;
  addTab: (tab: Tab) => void;
  removeTab: (tabId: string) => void;
  updateTab: (tabId: string, updates: Partial<Tab>) => void;
  setActiveTabId: (tabId: string) => void;
  setEditorViewMode: (mode: EditorViewMode) => void;
  setEditorLayoutMode: (mode: EditorLayoutMode) => void;
  reset: () => void;
}

const defaultTabs: Tab[] = [{ id: 'graph-main', title: 'Graph View', type: 'graph' }];

function syncUISlice(get: () => UIState): void {
  if (workspaceStateService.isProjecting) return;
  const s = get();
  workspaceStateService.notifyUIChanged({
    activeTool: s.activeTool,
    activeRightTool: s.activeRightTool ?? 'settings',
    rightSidebarOpen: s.rightSidebarOpen,
    leftSidebarPinned: s.leftSidebarPinned,
    rightSidebarPinned: s.rightSidebarPinned,
    expandedFolderIds: s.expandedFolderIds,
    editorViewMode: s.editorViewMode,
    editorLayoutMode: s.editorLayoutMode,
  });
}

export const useUIStore = create<UIState>()(
  devtools(
    (set, get) => ({
      activeTool: null,
      activeRightTool: 'settings',
      sidebarOpen: false,
      rightSidebarOpen: false,
      leftSidebarPinned: false,
      rightSidebarPinned: false,
      tabs: defaultTabs,
      activeTabId: 'graph-main',
      editorViewMode: 'source',
      editorLayoutMode: 'narrow',
      expandedFolderIds: [],
      shareDrawerOpen: false,
      shareDrawerTab: 'share',
      shareDrawerScope: 'vault',
      shareDrawerNodeId: null,
      hasUnpublishedChanges: false,
      unpublishedVersionNumber: null,
      vcsHistoryScope: 'note',
      activeHistoryPreview: null,

      applyStateProjection: (ui) => {
        set(
          {
            activeTool: ui.activeTool,
            activeRightTool: ui.activeRightTool ?? 'settings',
            sidebarOpen: ui.activeTool !== null,
            rightSidebarOpen: ui.rightSidebarOpen,
            leftSidebarPinned: ui.leftSidebarPinned,
            rightSidebarPinned: ui.rightSidebarPinned,
            expandedFolderIds: ui.expandedFolderIds,
            editorViewMode: ui.editorViewMode,
            editorLayoutMode: ui.editorLayoutMode,
          },
          false,
          'applyStateProjection',
        );
      },

      setActiveTool: (tool) => {
        set(
          (state) => {
            const isMobileViewport =
              typeof window !== 'undefined' && window.innerWidth < 768;
            return {
              activeTool: tool,
              sidebarOpen: tool !== null,
              rightSidebarOpen:
                isMobileViewport && tool !== null ? false : state.rightSidebarOpen,
            };
          },
          false,
          'setActiveTool',
        );
        syncUISlice(get);
      },

      setActiveRightTool: (tool) => {
        set(
          (state) => {
            const isMobileViewport =
              typeof window !== 'undefined' && window.innerWidth < 768;
            return {
              activeRightTool: tool,
              rightSidebarOpen: tool !== null,
              ...(tool !== null && isMobileViewport ? { activeTool: null, sidebarOpen: false } : {}),
            };
          },
          false,
          'setActiveRightTool',
        );
        syncUISlice(get);
      },

      setRightSidebarOpen: (open) => {
        set(
          (state) => {
            const isMobileViewport =
              typeof window !== 'undefined' && window.innerWidth < 768;
            return {
              rightSidebarOpen: open,
              ...(open && isMobileViewport ? { activeTool: null, sidebarOpen: false } : {}),
            };
          },
          false,
          'setRightSidebarOpen',
        );
        syncUISlice(get);
      },

      toggleRightSidebar: () => {
        const next = !get().rightSidebarOpen;
        get().setRightSidebarOpen(next);
      },

      setLeftSidebarPinned: (pinned) => {
        set({ leftSidebarPinned: pinned }, false, 'setLeftSidebarPinned');
        syncUISlice(get);
      },

      toggleLeftSidebarPin: () => {
        set((state) => ({ leftSidebarPinned: !state.leftSidebarPinned }), false, 'toggleLeftSidebarPin');
        syncUISlice(get);
      },

      setRightSidebarPinned: (pinned) => {
        set({ rightSidebarPinned: pinned }, false, 'setRightSidebarPinned');
        syncUISlice(get);
      },

      toggleRightSidebarPin: () => {
        set((state) => ({ rightSidebarPinned: !state.rightSidebarPinned }), false, 'toggleRightSidebarPin');
        syncUISlice(get);
      },

      closeUnpinnedSidebars: () => {
        let changed = false;
        set(
          (state) => {
            const closeLeft = state.activeTool !== null && !state.leftSidebarPinned;
            const closeRight = state.rightSidebarOpen && !state.rightSidebarPinned;
            if (!closeLeft && !closeRight) return state;
            changed = true;
            return {
              ...(closeLeft ? { activeTool: null, sidebarOpen: false } : {}),
              ...(closeRight ? { rightSidebarOpen: false } : {}),
            };
          },
          false,
          'closeUnpinnedSidebars',
        );
        if (changed) syncUISlice(get);
      },

      setExpandedFolderIds: (ids) => {
        set({ expandedFolderIds: ids }, false, 'setExpandedFolderIds');
        syncUISlice(get);
      },

      revealFolderPath: (folderId, nodes) => {
        const byId = new Map(nodes.map((node) => [node.id, node]));
        const path: string[] = [];
        let current = byId.get(folderId);
        const visited = new Set<string>();
        while (current && !visited.has(current.id)) {
          visited.add(current.id);
          path.unshift(current.id);
          current = current.parentId ? byId.get(current.parentId) : undefined;
        }
        set(
          (state) => ({
            activeTool: 'files',
            sidebarOpen: true,
            expandedFolderIds: path,
            rightSidebarOpen:
              typeof window !== 'undefined' && window.innerWidth < 768
                ? false
                : state.rightSidebarOpen,
          }),
          false,
          'revealFolderPath',
        );
        syncUISlice(get);
      },

      toggleSidebar: () =>
        set((state) => ({ sidebarOpen: !state.sidebarOpen }), false, 'toggleSidebar'),

      setSidebarOpen: (open) => set({ sidebarOpen: open }, false, 'setSidebarOpen'),

      setTabs: (tabs) => set({ tabs }, false, 'setTabs'),

      addTab: (tab) =>
        set(
          (state) => {
            const existingTab = state.tabs.find(
              (t) => t.type === tab.type && t.nodeId === tab.nodeId,
            );
            if (existingTab) {
              return { activeTabId: existingTab.id };
            }
            return { tabs: [...state.tabs, tab], activeTabId: tab.id };
          },
          false,
          'addTab',
        ),

      removeTab: (tabId) =>
        set(
          (state) => {
            const newTabs = state.tabs.filter((t) => t.id !== tabId);
            let newActiveId = state.activeTabId;
            if (state.activeTabId === tabId && newTabs.length > 0) {
              const removedIndex = state.tabs.findIndex((t) => t.id === tabId);
              newActiveId = newTabs[Math.max(0, removedIndex - 1)]?.id || newTabs[0].id;
            }
            return { tabs: newTabs, activeTabId: newActiveId };
          },
          false,
          'removeTab',
        ),

      updateTab: (tabId, updates) =>
        set(
          (state) => ({
            tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, ...updates } : tab)),
          }),
          false,
          'updateTab',
        ),

      setActiveTabId: (tabId) => set({ activeTabId: tabId }, false, 'setActiveTabId'),

      setEditorViewMode: (mode) => {
        set({ editorViewMode: mode }, false, 'setEditorViewMode');
        syncUISlice(get);
      },

      setEditorLayoutMode: (mode) => {
        set({ editorLayoutMode: mode }, false, 'setEditorLayoutMode');
        syncUISlice(get);
      },

      openShareDrawer: (opts) => {
        if (opts?.tab === 'versions') {
          get().openVersionHistory({
            scope: opts.scope === 'vault' ? 'vault' : 'note',
          });
          set({ shareDrawerOpen: false }, false, 'openShareDrawer:routeVersions');
          return;
        }
        set(
          (state) => ({
            activeTool: 'share', // <-- Buka widget dock sidebar kiri
            shareDrawerOpen: false, // <-- Pastikan modal dialog mengambang tidak muncul
            shareDrawerTab: opts?.tab
              ? normalizeShareTab(opts.tab)
              : normalizeShareTab(state.shareDrawerTab),
            shareDrawerScope: opts?.scope ?? state.shareDrawerScope,
          }),
          false,
          'openShareDrawer:sidebarWidget',
        );
      },

      closeShareDrawer: () => set({ shareDrawerOpen: false }, false, 'closeShareDrawer'),
      setShareDrawerTab: (tab) =>
        set({ shareDrawerTab: normalizeShareTab(tab) }, false, 'setShareDrawerTab'),
      setShareDrawerScope: (scope) => set({ shareDrawerScope: scope }, false, 'setShareDrawerScope'),
      setUnpublishedStatus: (hasChanges, versionNumber = null) =>
        set(
          {
            hasUnpublishedChanges: hasChanges,
            unpublishedVersionNumber: hasChanges ? (versionNumber ?? null) : null,
          },
          false,
          'setUnpublishedStatus',
        ),
      setVcsHistoryScope: (scope) =>
        set({ vcsHistoryScope: scope }, false, 'setVcsHistoryScope'),
      openVersionHistory: (opts) => {
        const nextScope: VcsHistoryScope = opts?.scope ?? 'note';
        const targetSide = opts?.side ?? 'right';
        set({ vcsHistoryScope: nextScope }, false, 'openVersionHistory:scope');
        if (targetSide === 'left') {
          get().setActiveTool('vcs');
        } else {
          get().setActiveRightTool('vcs');
        }
      },
      openHistoryPreview: (preview) =>
        set({ activeHistoryPreview: preview }, false, 'openHistoryPreview'),
      clearHistoryPreview: () =>
        set({ activeHistoryPreview: null }, false, 'clearHistoryPreview'),

      reset: () => {
        set(
          {
            activeTool: null,
            activeRightTool: 'vcs',
            sidebarOpen: false,
            rightSidebarOpen: false,
            leftSidebarPinned: false,
            rightSidebarPinned: false,
            tabs: defaultTabs,
            activeTabId: 'graph-main',
            editorViewMode: 'source',
            editorLayoutMode: 'narrow',
            expandedFolderIds: [],
            shareDrawerOpen: false,
            shareDrawerTab: 'share',
            shareDrawerScope: 'vault',
            shareDrawerNodeId: null,
            hasUnpublishedChanges: false,
            unpublishedVersionNumber: null,
            vcsHistoryScope: 'note',
            activeHistoryPreview: null,
          },
          false,
          'reset',
        );
        syncUISlice(get);
      },
    }),
    { name: 'UIStore' },
  ),
);

workspaceStateService.registerUIBridge((ui) => {
  useUIStore.getState().applyStateProjection(ui);
});
