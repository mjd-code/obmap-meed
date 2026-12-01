/**
 * Workspace store — single source of truth for layout, open leaves and the
 * active leaf. Volatile layout is persisted per vault in `.sidra/workspace-state.json`
 * via `workspaceStateService` without touching `.sidra/config.json` (ADR-0019, AC-8).
 */

import { create } from 'zustand';
import { workspaceStateService } from '@/domains/workspace/shared/api/WorkspaceStateService';
import { disposeLeafConfigStore } from '@/domains/graph/shared/stores/useLeafGraphConfigStore';
import { disposeLeafInteractionStore } from '@/domains/graph/shared/stores/useGraphInteractionStore';
import type {
  OpenMode,
  ViewState,
  VolatileExplorerTabState,
  WorkspaceGroup,
  WorkspaceLeaf,
  WorkspaceNode,
  WorkspaceSplit,
} from '@/domains/workspace/shared/utils/workspace.types';

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;

const disposeRemovedGraphLeaves = (leaves: WorkspaceLeaf[]) => {
  for (const leaf of leaves) {
    if (leaf.view.type === 'graph' || leaf.view.type === 'canvas') {
      disposeLeafConfigStore(leaf.id);
      disposeLeafInteractionStore(leaf.id);
    }
  }
};

export const createLeaf = (view: ViewState): WorkspaceLeaf => ({
  kind: 'leaf',
  id: uid('leaf'),
  view,
  pinned: false,
});

export const createGroup = (leaves: WorkspaceLeaf[]): WorkspaceGroup => ({
  kind: 'group',
  id: uid('group'),
  leaves,
  activeLeafId: leaves[0]?.id ?? null,
});

const defaultRoot = (): WorkspaceNode =>
  createGroup([createLeaf({ type: 'graph', title: 'Graph View' })]);

/* ---------------------------------- tree ---------------------------------- */

function mapTree(node: WorkspaceNode, fn: (n: WorkspaceNode) => WorkspaceNode): WorkspaceNode {
  if (node.kind === 'split') {
    const children = node.children.map((c) => mapTree(c, fn));
    return fn({ ...node, children });
  }
  return fn(node);
}

function findGroup(node: WorkspaceNode, groupId: string): WorkspaceGroup | null {
  if (node.kind === 'group') return node.id === groupId ? node : null;
  for (const child of node.children) {
    const found = findGroup(child, groupId);
    if (found) return found;
  }
  return null;
}

export function allGroups(node: WorkspaceNode): WorkspaceGroup[] {
  if (node.kind === 'group') return [node];
  return node.children.flatMap(allGroups);
}

function findLeafGroup(
  node: WorkspaceNode,
  leafId: string,
): { group: WorkspaceGroup; leaf: WorkspaceLeaf } | null {
  for (const group of allGroups(node)) {
    const leaf = group.leaves.find((l) => l.id === leafId);
    if (leaf) return { group, leaf };
  }
  return null;
}

/** Removes empty groups and collapses splits with a single child. */
function prune(node: WorkspaceNode): WorkspaceNode | null {
  if (node.kind === 'group') return node.leaves.length > 0 ? node : null;
  const children = node.children.map(prune).filter((c): c is WorkspaceNode => c !== null);
  if (children.length === 0) return null;
  if (children.length === 1) return children[0];
  const sizes = children.map(() => 100 / children.length);
  return { ...node, children, sizes };
}

function replaceNode(
  node: WorkspaceNode,
  targetId: string,
  replacement: WorkspaceNode,
): WorkspaceNode {
  if (node.id === targetId) return replacement;
  if (node.kind === 'split') {
    return { ...node, children: node.children.map((c) => replaceNode(c, targetId, replacement)) };
  }
  return node;
}

/* --------------------------------- store ---------------------------------- */

export interface TogglePinResult {
  success: boolean;
  pinned?: boolean;
  error?: string;
}

interface WorkspaceState {
  vaultId: string | null;
  root: WorkspaceNode;
  activeGroupId: string | null;
  layouts: Record<string, { root: WorkspaceNode; activeGroupId: string | null }>;

  loadVaultLayout: (vaultId: string | null) => void;
  applyStateProjection: (vaultId: string | null, root: WorkspaceNode, activeGroupId: string | null) => void;
  getActiveGroup: () => WorkspaceGroup | null;
  getActiveLeaf: () => WorkspaceLeaf | null;

  findLeafById: (leafId: string) => WorkspaceLeaf | null;

  openView: (view: ViewState, mode?: OpenMode) => void;
  openFile: (nodeId: string, title: string, mode?: OpenMode) => void;
  closeLeaf: (leafId: string) => void;
  closeLeavesToRight: (groupId: string, leafId: string) => void;
  closeAllLeaves: (groupId: string) => void;
  closeGroup: (groupId: string) => void;
  setActiveLeaf: (groupId: string, leafId: string) => void;
  setActiveGroup: (groupId: string) => void;
  getPinnedCount: () => number;
  togglePin: (leafId: string) => TogglePinResult;
  renameLeaf: (nodeId: string, title: string) => void;
  setLeafView: (leafId: string, view: ViewState) => void;
  setLeafMode: (leafId: string, mode: 'reading' | 'live' | 'source') => void;
  patchLeafExplorerState: (leafId: string, patch: Partial<VolatileExplorerTabState>) => void;
  splitGroup: (groupId: string, direction: 'horizontal' | 'vertical') => void;
  setSizes: (splitId: string, sizes: number[]) => void;
  moveLeaf: (leafId: string, targetGroupId: string, index?: number) => void;
  moveLeafToNewSplit: (
    leafId: string,
    targetGroupId: string,
    direction: 'horizontal' | 'vertical',
    before: boolean,
  ) => void;
  resetLayout: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => {
  const commit = (root: WorkspaceNode | null, activeGroupId?: string | null) => {
    const next = root ?? defaultRoot();
    const groups = allGroups(next);
    const active =
      activeGroupId && groups.some((g) => g.id === activeGroupId)
        ? activeGroupId
        : groups.some((g) => g.id === get().activeGroupId)
          ? get().activeGroupId
          : (groups[0]?.id ?? null);
    const { vaultId, layouts } = get();
    set({
      root: next,
      activeGroupId: active,
      layouts: vaultId
        ? { ...layouts, [vaultId]: { root: next, activeGroupId: active } }
        : layouts,
    });
    if (!workspaceStateService.isProjecting) {
      workspaceStateService.notifyWorkspaceChanged(vaultId, next, active);
    }
  };

  const updateGroup = (groupId: string, fn: (g: WorkspaceGroup) => WorkspaceGroup) => {
    const root = mapTree(get().root, (n) =>
      n.kind === 'group' && n.id === groupId ? fn(n) : n,
    );
    commit(prune(root));
  };

  const sortPinnedFirst = (leaves: WorkspaceLeaf[]): WorkspaceLeaf[] => {
    const pinned = leaves.filter((l) => l.pinned);
    const unpinned = leaves.filter((l) => !l.pinned);
    return [...pinned, ...unpinned];
  };

  return {
    vaultId: null,
    root: defaultRoot(),
    activeGroupId: null,
    layouts: {},

    applyStateProjection: (vaultId, root, activeGroupId) => {
      const groups = allGroups(root);
      const active =
        activeGroupId && groups.some((g) => g.id === activeGroupId)
          ? activeGroupId
          : (groups[0]?.id ?? null);
      set((state) => ({
        vaultId,
        root,
        activeGroupId: active,
        layouts: vaultId
          ? { ...state.layouts, [vaultId]: { root, activeGroupId: active } }
          : state.layouts,
      }));
    },

    loadVaultLayout: (vaultId) => {
      const inMem = vaultId ? get().layouts[vaultId] : undefined;
      const fromBundle = !inMem ? workspaceStateService.getCachedLayout(vaultId) : null;
      const root = inMem?.root ?? fromBundle?.root ?? defaultRoot();
      const savedActive = inMem?.activeGroupId ?? fromBundle?.activeGroupId;
      const groups = allGroups(root);
      set({
        vaultId,
        root,
        activeGroupId:
          savedActive && groups.some((g) => g.id === savedActive)
            ? savedActive
            : (groups[0]?.id ?? null),
      });
    },

    getActiveGroup: () => {
      const { root, activeGroupId } = get();
      const groups = allGroups(root);
      return groups.find((g) => g.id === activeGroupId) ?? groups[0] ?? null;
    },

    getActiveLeaf: () => {
      const group = get().getActiveGroup();
      if (!group) return null;
      return group.leaves.find((l) => l.id === group.activeLeafId) ?? null;
    },

    openView: (view, mode = 'tab') => {
      const state = get();
      const group = state.getActiveGroup();
      if (!group) return;

      const activeLeaf = group.leaves.find((l) => l.id === group.activeLeafId);
      if (
        activeLeaf &&
        activeLeaf.view.type === view.type &&
        activeLeaf.view.canvasMode === view.canvasMode &&
        activeLeaf.view.nodeId === view.nodeId &&
        activeLeaf.view.settingsSection === view.settingsSection
      ) {
        if (view.explorerState) {
          get().patchLeafExplorerState(activeLeaf.id, view.explorerState);
        }
        return;
      }

      const existing = allGroups(state.root)
        .flatMap((g) => g.leaves.map((l) => ({ g, l })))
        .find(
          ({ l }) =>
            l.view.type === view.type &&
            (view.nodeId ? l.view.nodeId === view.nodeId : !l.view.nodeId),
        );

      if (existing && mode === 'tab') {
        updateGroup(existing.g.id, (g) => ({
          ...g,
          activeLeafId: existing.l.id,
          leaves: g.leaves.map((leaf) =>
            leaf.id === existing.l.id
              ? {
                  ...leaf,
                  view: {
                    ...leaf.view,
                    ...view,
                    explorerState:
                      view.explorerState || leaf.view.explorerState
                        ? { ...leaf.view.explorerState, ...view.explorerState }
                        : undefined,
                  },
                }
              : leaf,
          ),
        }));
        set({ activeGroupId: existing.g.id });
        return;
      }

      const leaf = createLeaf(view);

      if (mode === 'tab') {
        updateGroup(group.id, (g) => ({
          ...g,
          leaves: [...g.leaves, leaf],
          activeLeafId: leaf.id,
        }));
        return;
      }

      const direction = mode === 'split-vertical' ? 'vertical' : 'horizontal';
      const newGroup = createGroup([leaf]);
      const split: WorkspaceSplit = {
        kind: 'split',
        id: uid('split'),
        direction,
        children: [group, newGroup],
        sizes: [50, 50],
      };
      commit(prune(replaceNode(state.root, group.id, split)), newGroup.id);
    },

    openFile: (nodeId, title, mode = 'tab') =>
      get().openView({ type: 'markdown', nodeId, title }, mode),

    closeLeaf: (leafId) => {
      const found = findLeafGroup(get().root, leafId);
      if (!found) return;
      const { group } = found;
      const closingLeaf = group.leaves.find((l) => l.id === leafId);
      const leaves = group.leaves.filter((l) => l.id !== leafId);
      const activeLeafId =
        group.activeLeafId === leafId
          ? (leaves[leaves.length - 1]?.id ?? null)
          : group.activeLeafId;
      updateGroup(group.id, (g) => ({ ...g, leaves, activeLeafId }));
      if (closingLeaf) disposeRemovedGraphLeaves([closingLeaf]);
    },

    closeLeavesToRight: (groupId, leafId) => {
      const state = get();
      const group = findGroup(state.root, groupId);
      if (!group) return;

      const targetIndex = group.leaves.findIndex((l) => l.id === leafId);
      if (targetIndex === -1) return;

      const removedLeaves = group.leaves.filter(
        (leaf, index) => index > targetIndex && !leaf.pinned,
      );
      const newLeaves = group.leaves.filter((leaf, index) => {
        if (index <= targetIndex) return true;
        return leaf.pinned;
      });

      const activeStillExists = newLeaves.some((l) => l.id === group.activeLeafId);
      const activeLeafId = activeStillExists ? group.activeLeafId : leafId;

      updateGroup(groupId, (g) => ({
        ...g,
        leaves: newLeaves,
        activeLeafId,
      }));
      disposeRemovedGraphLeaves(removedLeaves);
    },

    closeAllLeaves: (groupId) => {
      const state = get();
      const group = findGroup(state.root, groupId);
      if (!group) return;

      const removedLeaves = group.leaves.filter((l) => !l.pinned);
      const pinnedLeaves = group.leaves.filter((l) => l.pinned);

      if (pinnedLeaves.length > 0) {
        const activeStillExists = pinnedLeaves.some((l) => l.id === group.activeLeafId);
        const activeLeafId = activeStillExists ? group.activeLeafId : pinnedLeaves[0].id;
        updateGroup(groupId, (g) => ({
          ...g,
          leaves: pinnedLeaves,
          activeLeafId,
        }));
      } else {
        const fallbackLeaf = createLeaf({ type: 'empty', title: 'New tab' });
        updateGroup(groupId, (g) => ({
          ...g,
          leaves: [fallbackLeaf],
          activeLeafId: fallbackLeaf.id,
        }));
      }
      disposeRemovedGraphLeaves(removedLeaves);
    },

    closeGroup: (groupId) => {
      const targetGroup = findGroup(get().root, groupId);
      const root = mapTree(get().root, (n) =>
        n.kind === 'group' && n.id === groupId ? { ...n, leaves: [], activeLeafId: null } : n,
      );
      commit(prune(root));
      if (targetGroup) disposeRemovedGraphLeaves(targetGroup.leaves);
    },

    setActiveLeaf: (groupId, leafId) => {
      set({ activeGroupId: groupId });
      updateGroup(groupId, (g) => ({ ...g, activeLeafId: leafId }));
    },

    setActiveGroup: (groupId) => {
      if (findGroup(get().root, groupId)) set({ activeGroupId: groupId });
    },

    getPinnedCount: () => {
      return allGroups(get().root)
        .flatMap((g) => g.leaves)
        .filter((l) => l.pinned).length;
    },

    togglePin: (leafId) => {
      const state = get();
      const found = findLeafGroup(state.root, leafId);
      if (!found) return { success: false, error: 'Tab tidak ditemukan' };

      const targetLeaf = found.leaf;
      const willBePinned = !targetLeaf.pinned;

      if (willBePinned) {
        const totalPinned = allGroups(state.root)
          .flatMap((g) => g.leaves)
          .filter((l) => l.pinned).length;

        if (totalPinned >= 7) {
          return {
            success: false,
            error: 'Maksimal 7 tab yang dapat di-pin (batas maksimum tercapai).',
          };
        }
      }

      updateGroup(found.group.id, (g) => {
        const updated = g.leaves.map((l) =>
          l.id === leafId ? { ...l, pinned: willBePinned } : l,
        );
        const leaves = sortPinnedFirst(updated);
        return {
          ...g,
          leaves,
          activeLeafId: leafId,
        };
      });

      return { success: true, pinned: willBePinned };
    },

    findLeafById: (leafId: string): WorkspaceLeaf | null => {
      const state = get();
      for (const group of allGroups(state.root)) {
        const found = group.leaves.find((l) => l.id === leafId);
        if (found) return found;
      }
      return null;
    },

    setLeafView: (leafId, view) => {
      let hasChanged = false;
      const currentRoot = get().root;

      const root = mapTree(currentRoot, (n) => {
        if (n.kind !== 'group') return n;

        const target = n.leaves.find((l) => l.id === leafId);
        if (!target) return n;

        if (
          target.view.type === view.type &&
          target.view.title === view.title &&
          target.view.mode === view.mode &&
          target.view.canvasMode === view.canvasMode &&
          target.view.nodeId === view.nodeId &&
          target.view.settingsSection === view.settingsSection
        ) {
          return n;
        }

        hasChanged = true;
        return {
          ...n,
          leaves: n.leaves.map((l) => (l.id === leafId ? { ...l, view } : l)),
        };
      });

      if (hasChanged) {
        commit(root);
      }
    },

    setLeafMode: (leafId, mode) => {
      let hasChanged = false;
      const root = mapTree(get().root, (n) => {
        if (n.kind !== 'group') return n;
        const target = n.leaves.find((l) => l.id === leafId);
        if (!target || target.view.mode === mode) return n;
        hasChanged = true;
        return {
          ...n,
          leaves: n.leaves.map((l) =>
            l.id === leafId ? { ...l, view: { ...l.view, mode } } : l,
          ),
        };
      });
      if (hasChanged) {
        commit(root);
      }
    },

    patchLeafExplorerState: (leafId, patch) => {
      let hasChanged = false;
      const root = mapTree(get().root, (n) => {
        if (n.kind !== 'group') return n;
        const target = n.leaves.find((l) => l.id === leafId);
        if (!target) return n;
        const prev = target.view.explorerState ?? {};
        const nextExplorerState: VolatileExplorerTabState = { ...prev, ...patch };
        if (JSON.stringify(prev) === JSON.stringify(nextExplorerState)) return n;
        hasChanged = true;
        return {
          ...n,
          leaves: n.leaves.map((l) =>
            l.id === leafId
              ? { ...l, view: { ...l.view, explorerState: nextExplorerState } }
              : l,
          ),
        };
      });
      if (hasChanged) commit(root);
    },

    renameLeaf: (nodeId, title) => {
      let changed = false;
      const root = mapTree(get().root, (n) => {
        if (n.kind !== 'group') return n;
        const hasMatch = n.leaves.some((l) => l.view.nodeId === nodeId && l.view.title !== title);
        if (!hasMatch) return n;
        changed = true;
        return {
          ...n,
          leaves: n.leaves.map((l) =>
            l.view.nodeId === nodeId && l.view.title !== title
              ? { ...l, view: { ...l.view, title } }
              : l,
          ),
        };
      });
      if (changed) {
        commit(root);
      }
    },

    splitGroup: (groupId, direction) => {
      const state = get();
      const group = findGroup(state.root, groupId);
      if (!group) return;
      const active = group.leaves.find((l) => l.id === group.activeLeafId);
      const leaf = createLeaf(
        active ? { ...active.view } : { type: 'empty', title: 'New tab' },
      );
      const newGroup = createGroup([leaf]);
      const split: WorkspaceSplit = {
        kind: 'split',
        id: uid('split'),
        direction,
        children: [group, newGroup],
        sizes: [50, 50],
      };
      commit(prune(replaceNode(state.root, group.id, split)), newGroup.id);
    },

    setSizes: (splitId, sizes) => {
      const root = mapTree(get().root, (n) =>
        n.kind === 'split' && n.id === splitId ? { ...n, sizes } : n,
      );
      commit(root);
    },

    moveLeaf: (leafId, targetGroupId, index) => {
      const state = get();
      const found = findLeafGroup(state.root, leafId);
      if (!found) return;
      const { leaf, group: source } = found;

      let root = mapTree(state.root, (n) => {
        if (n.kind !== 'group') return n;
        if (n.id === source.id) {
          const leaves = n.leaves.filter((l) => l.id !== leafId);
          return {
            ...n,
            leaves,
            activeLeafId:
              n.activeLeafId === leafId
                ? (leaves[leaves.length - 1]?.id ?? null)
                : n.activeLeafId,
          };
        }
        return n;
      });

      root = mapTree(root, (n) => {
        if (n.kind !== 'group' || n.id !== targetGroupId) return n;
        const leaves = [...n.leaves];
        const at =
          index === undefined ? leaves.length : Math.max(0, Math.min(index, leaves.length));
        leaves.splice(at, 0, leaf);
        const sortedLeaves = sortPinnedFirst(leaves);
        return { ...n, leaves: sortedLeaves, activeLeafId: leaf.id };
      });

      commit(prune(root), targetGroupId);
    },

    moveLeafToNewSplit: (leafId, targetGroupId, direction, before) => {
      const state = get();
      const found = findLeafGroup(state.root, leafId);
      const target = findGroup(state.root, targetGroupId);
      if (!found || !target) return;
      if (found.group.id === targetGroupId && found.group.leaves.length === 1) return;

      let root = mapTree(state.root, (n) => {
        if (n.kind !== 'group' || n.id !== found.group.id) return n;
        const leaves = n.leaves.filter((l) => l.id !== leafId);
        return {
          ...n,
          leaves,
          activeLeafId:
            n.activeLeafId === leafId
              ? (leaves[leaves.length - 1]?.id ?? null)
              : n.activeLeafId,
        };
      });

      const currentTarget = findGroup(root, targetGroupId);
      if (!currentTarget) return;
      const newGroup = createGroup([{ ...found.leaf }]);
      const split: WorkspaceSplit = {
        kind: 'split',
        id: uid('split'),
        direction,
        children: before ? [newGroup, currentTarget] : [currentTarget, newGroup],
        sizes: [50, 50],
      };
      root = replaceNode(root, targetGroupId, split);
      commit(prune(root), newGroup.id);
    },

    resetLayout: () => commit(defaultRoot()),
  };
});

workspaceStateService.registerWorkspaceBridge((payload) => {
  if (payload.root) {
    useWorkspaceStore
      .getState()
      .applyStateProjection(payload.vaultId, payload.root, payload.activeGroupId);
  }
});
