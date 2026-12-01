/**
 * WorkspaceStateService — Isolates volatile workspace UI state (open leaves, splits,
 * active dock/tool, sidebar pins, expanded folders, editor mode) inside `.sidra/workspace-state.json`
 * so tab/panel interaction NEVER dirties `.sidra/config.json` (ADR-0019, `sidra-config.md` AC-8).
 */

import { z } from 'zod';
import {
  SIDRA_WORKSPACE_STATE_REL_PATH,
  sidraBundleService,
} from '@/domains/vault/shared/api/SidraBundleService';
import type { WorkspaceNode } from '@/domains/workspace/shared/utils/workspace.types';
import { SIDRA_STORAGE_KEYS } from '@/global/utils/storageKeyMigrator';

export const workspaceStateV1Schema = z.object({
  version: z.literal(1),
  updated_at: z.string(),
  layout: z.object({
    root: z.unknown(),
    activeGroupId: z.string().nullable(),
  }),
  ui: z.object({
    activeTool: z.string().nullable(),
    activeRightTool: z.string().nullable().default('settings'),
    rightSidebarOpen: z.boolean(),
    leftSidebarPinned: z.boolean(),
    rightSidebarPinned: z.boolean(),
    expandedFolderIds: z.array(z.string()),
    editorViewMode: z.enum(['source', 'preview', 'split']),
    editorLayoutMode: z.enum(['wide', 'narrow']),
  }),
});

export type WorkspaceStateSnapshotV1 = z.infer<typeof workspaceStateV1Schema>;

export interface WorkspaceLayoutBridgePayload {
  vaultId: string | null;
  root: WorkspaceNode | null;
  activeGroupId: string | null;
}

export type UIVolatileSnapshot = WorkspaceStateSnapshotV1['ui'];

type WorkspaceBridgeFn = (payload: WorkspaceLayoutBridgePayload) => void;
type UIBridgeFn = (ui: UIVolatileSnapshot) => void;

const DEFAULT_VAULT_ID = 'local-default';

export function buildDefaultUISnapshot(): UIVolatileSnapshot {
  return {
    activeTool: null,
    activeRightTool: 'settings',
    rightSidebarOpen: false,
    leftSidebarPinned: false,
    rightSidebarPinned: false,
    expandedFolderIds: [],
    editorViewMode: 'source',
    editorLayoutMode: 'narrow',
  };
}

function isWorkspaceNodeLike(val: unknown): val is WorkspaceNode {
  return Boolean(val && typeof val === 'object' && ('kind' in (val as Record<string, unknown>)));
}

export class WorkspaceStateService {
  private activeVaultId = DEFAULT_VAULT_ID;
  private dirHandles = new Map<string, FileSystemDirectoryHandle>();
  private statesByVault = new Map<string, WorkspaceStateSnapshotV1>();
  private projectingDepth = 0;
  private pendingPersistPromise: Promise<void> = Promise.resolve();

  private workspaceBridge: WorkspaceBridgeFn | null = null;
  private uiBridge: UIBridgeFn | null = null;

  get isProjecting(): boolean {
    return this.projectingDepth > 0;
  }

  registerWorkspaceBridge(fn: WorkspaceBridgeFn): void {
    this.workspaceBridge = fn;
  }

  registerUIBridge(fn: UIBridgeFn): void {
    this.uiBridge = fn;
  }

  setActiveDirectoryHandle(vaultId: string, handle: FileSystemDirectoryHandle | null | undefined): void {
    if (!vaultId) return;
    if (handle) this.dirHandles.set(vaultId, handle);
    else this.dirHandles.delete(vaultId);
  }

  private runWithProjectionGuard(fn: () => void): void {
    this.projectingDepth += 1;
    try {
      fn();
    } finally {
      this.projectingDepth -= 1;
    }
  }

  private getOrCreateState(vaultId: string): WorkspaceStateSnapshotV1 {
    const existing = this.statesByVault.get(vaultId);
    if (existing) return existing;

    const cached = this.readCache(vaultId);
    if (cached) {
      this.statesByVault.set(vaultId, cached);
      return cached;
    }

    const fresh: WorkspaceStateSnapshotV1 = {
      version: 1,
      updated_at: new Date().toISOString(),
      layout: { root: null, activeGroupId: null },
      ui: buildDefaultUISnapshot(),
    };
    this.statesByVault.set(vaultId, fresh);
    return fresh;
  }

  getCachedLayout(vaultId: string | null): { root: WorkspaceNode | null; activeGroupId: string | null } | null {
    if (!vaultId) return null;
    const state = this.statesByVault.get(vaultId) ?? this.readCache(vaultId);
    if (!state || !isWorkspaceNodeLike(state.layout.root)) return null;
    return {
      root: state.layout.root,
      activeGroupId: state.layout.activeGroupId,
    };
  }

  private writeCache(vaultId: string, snapshot: WorkspaceStateSnapshotV1): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        `${SIDRA_STORAGE_KEYS.LS_WORKSPACE_STATE_CACHE}${vaultId}`,
        JSON.stringify(snapshot),
      );
    } catch {
      /* ignore private-mode quota issues */
    }
  }

  private readCache(vaultId: string): WorkspaceStateSnapshotV1 | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(`${SIDRA_STORAGE_KEYS.LS_WORKSPACE_STATE_CACHE}${vaultId}`);
      if (!raw) return null;
      const check = workspaceStateV1Schema.safeParse(JSON.parse(raw));
      return check.success ? check.data : null;
    } catch {
      return null;
    }
  }

  async hydrateVault(
    vaultId: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<WorkspaceStateSnapshotV1> {
    const id = vaultId || DEFAULT_VAULT_ID;
    this.activeVaultId = id;
    if (dirHandle) this.dirHandles.set(id, dirHandle);

    const raw = await sidraBundleService.loadTextAsset(id, SIDRA_WORKSPACE_STATE_REL_PATH, dirHandle);
    let snapshot: WorkspaceStateSnapshotV1 | null = null;
    if (raw) {
      try {
        const parsed = workspaceStateV1Schema.safeParse(JSON.parse(raw));
        if (parsed.success) snapshot = parsed.data;
      } catch {
        snapshot = null;
      }
    }

    if (!snapshot) {
      snapshot = this.getOrCreateState(id);
      await sidraBundleService.saveTextAsset(
        id,
        SIDRA_WORKSPACE_STATE_REL_PATH,
        JSON.stringify(snapshot, null, 2),
        dirHandle,
      );
    }

    this.statesByVault.set(id, snapshot);
    this.writeCache(id, snapshot);

    this.runWithProjectionGuard(() => {
      if (isWorkspaceNodeLike(snapshot.layout.root)) {
        this.workspaceBridge?.({
          vaultId: id,
          root: snapshot.layout.root,
          activeGroupId: snapshot.layout.activeGroupId,
        });
      }
      this.uiBridge?.(snapshot.ui);
    });

    return snapshot;
  }

  notifyWorkspaceChanged(
    vaultId: string | null,
    root: WorkspaceNode,
    activeGroupId: string | null,
  ): void {
    if (this.isProjecting) return;
    const id = vaultId || this.activeVaultId || DEFAULT_VAULT_ID;
    this.activeVaultId = id;
    const prev = this.getOrCreateState(id);
    const next: WorkspaceStateSnapshotV1 = {
      ...prev,
      version: 1,
      updated_at: new Date().toISOString(),
      layout: { root, activeGroupId },
    };
    this.commitSnapshot(id, next);
  }

  notifyUIChanged(patch: Partial<UIVolatileSnapshot>, vaultId?: string | null): void {
    if (this.isProjecting) return;
    const id = vaultId || this.activeVaultId || DEFAULT_VAULT_ID;
    const prev = this.getOrCreateState(id);
    const next: WorkspaceStateSnapshotV1 = {
      ...prev,
      version: 1,
      updated_at: new Date().toISOString(),
      ui: {
        ...prev.ui,
        ...patch,
      },
    };
    this.commitSnapshot(id, next);
  }

  private commitSnapshot(vaultId: string, snapshot: WorkspaceStateSnapshotV1): void {
    this.statesByVault.set(vaultId, snapshot);
    this.writeCache(vaultId, snapshot);
    const dirHandle = this.dirHandles.get(vaultId);
    const serialized = JSON.stringify(snapshot, null, 2);
    this.pendingPersistPromise = this.pendingPersistPromise
      .then(async () => {
        await sidraBundleService.saveTextAsset(
          vaultId,
          SIDRA_WORKSPACE_STATE_REL_PATH,
          serialized,
          dirHandle,
        );
      })
      .catch((err) => {
        console.warn('[WorkspaceStateService] Failed persisting .sidra/workspace-state.json:', err);
      });
  }

  async flush(): Promise<void> {
    await this.pendingPersistPromise;
  }

  resetForTesting(): void {
    this.activeVaultId = DEFAULT_VAULT_ID;
    this.dirHandles.clear();
    this.statesByVault.clear();
    if (typeof localStorage !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(SIDRA_STORAGE_KEYS.LS_WORKSPACE_STATE_CACHE)) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
    }
  }
}

export const workspaceStateService = new WorkspaceStateService();
