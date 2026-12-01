/**
 * Typed Dependency-Inversion Port Registry (`ADR-0029`).
 *
 * Breaks mutual circular dependencies across `src/domains/*` without losing
 * type safety or adding eager imports to the entry bundle:
 * - Services self-register at module evaluation via `registerDomainPort`.
 * - Async consumers use `resolveDomainPort(key)` which awaits lazy dynamic
 *   import loaders if the target domain module has not yet been evaluated.
 */

import type { WorkspacePresetEntry } from "@/global/types/domainContracts";
import type { VaultManifestV4 } from "@/global/config/vaultManifestV4";

export interface UsernameAvailabilityPort {
  checkUsernameAvailability(
    candidateUsername: string,
    currentUserId?: string,
  ): Promise<{
    available: boolean;
    normalizedUsername: string;
    reason?: string;
  }>;
}

export interface VaultSyncAuthPort {
  clearLocalData(): Promise<void>;
}

export interface CommunityPresetsPort {
  listCommunityPresets(): Promise<WorkspacePresetEntry[]>;
}

export interface NotesPort {
  findNoteInVault(
    vaultId: string,
    nodeId: string,
    title: string,
  ): Promise<{ status: string; slug: string } | null>;
  publishOrUpdateNote(input: {
    vaultId: string;
    nodeId: string;
    title: string;
    content: string;
    status?: "published" | "in_review";
    frontmatter?: Record<string, unknown>;
    nodeType?: "folder" | "file" | "media" | "pdf";
    parentNoteId?: string | null;
    parentLocalId?: string | null;
    depth?: number;
    localNodeId?: string;
  }): Promise<{ slug: string }>;
}

export interface BundlePort {
  saveTextAsset(
    vaultId: string,
    relPath: string,
    text: string,
    rootHandle?: FileSystemDirectoryHandle | null,
  ): Promise<unknown>;
  loadTextAsset?(
    vaultId: string,
    relPath: string,
    rootHandle?: FileSystemDirectoryHandle | null,
  ): Promise<string | null>;
  listVaultBundle?(
    vaultId: string,
    prefix?: string,
  ): Promise<Array<{ path: string; text?: string }>>;
  deleteBundleAsset?(
    vaultId: string,
    relPath: string,
  ): Promise<void>;
  writeFileToDirectoryHandle(
    rootHandle: FileSystemDirectoryHandle,
    relPath: string,
    data: string | Uint8Array,
  ): Promise<boolean>;
  readFileFromDirectoryHandle(
    rootHandle: FileSystemDirectoryHandle,
    relPath: string,
    asBinary?: boolean,
  ): Promise<string | Uint8Array | null>;
}

export interface SyncGraphNodeLike {
  id: string;
  name?: string;
  content?: string;
  type?: string;
  parentId?: string | null;
  [key: string]: unknown;
}

export interface SyncGraphLinkLike {
  source: string | { id: string };
  target: string | { id: string };
  [key: string]: unknown;
}

export interface SyncEnginePort {
  syncVault(
    manager: unknown,
    vaultId: string,
  ): Promise<{
    success: boolean;
    queued?: boolean;
    error?: string;
    conflicts?: string[];
  }>;
  getDirty(vaultId: string): string[];
  applyRemoteSnapshot(
    manager: unknown,
    vaultId: string,
    remote: { nodes: SyncGraphNodeLike[]; links: SyncGraphLinkLike[] },
    options?: { cloudId?: string | null; remoteUpdatedAt?: string | null },
  ): string[];
  clearQueue(): Promise<void>;
}

export interface SyncCoordinatorPort {
  requestSync(
    reason?: "login" | "online" | "manual",
  ): Promise<{ success: boolean; syncedVaults?: number } | undefined>;
}

export interface ConfigSyncPort {
  syncVaultToDirectoryHandle(
    vaultId: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<void>;
  normalizeToVaultManifestV4(
    raw: unknown,
    fallback: { vaultId: string; name: string },
  ): {
    manifest: VaultManifestV4;
    migratedFromV3: boolean;
    extractedPluginKv?: Record<string, Record<string, unknown>>;
  };
}

export interface DomainPortsMap {
  usernameAvailability: UsernameAvailabilityPort;
  vaultSync: VaultSyncAuthPort;
  communityPresets: CommunityPresetsPort;
  notes: NotesPort;
  bundle: BundlePort;
  syncEngine: SyncEnginePort;
  syncCoordinator: SyncCoordinatorPort;
  configSync: ConfigSyncPort;
}

const portInstances = new Map<keyof DomainPortsMap, unknown>();
const customLoaders = new Map<keyof DomainPortsMap, () => Promise<unknown>>();
const pendingResolutions = new Map<keyof DomainPortsMap, Promise<unknown>>();

const DEFAULT_LOADERS: {
  [K in keyof DomainPortsMap]: () => Promise<void>;
} = {
  usernameAvailability: async () => {
    await import("@/domains/settings/shared/api/ProfileService");
  },
  vaultSync: async () => {
    await import("@/domains/vault/shared/api/VaultSyncService");
  },
  communityPresets: async () => {
    await import("@/domains/community/shared/api/CommunityDiscoveryService");
  },
  notes: async () => {
    await import("@/domains/vault/shared/api/NoteService");
  },
  bundle: async () => {
    await import("@/domains/vault/shared/api/SidraBundleService");
  },
  syncEngine: async () => {
    await import("@/domains/sync/shared/api/SyncEngine");
  },
  syncCoordinator: async () => {
    await import("@/domains/sync/shared/api/SyncCoordinator");
  },
  configSync: async () => {
    await import("@/domains/settings/shared/api/UnifiedConfigEngine");
  },
};

export function registerDomainPort<K extends keyof DomainPortsMap>(
  key: K,
  impl: DomainPortsMap[K],
): void {
  portInstances.set(key, impl);
}

export function registerDomainPortLoader<K extends keyof DomainPortsMap>(
  key: K,
  loader: () => Promise<DomainPortsMap[K]>,
): void {
  customLoaders.set(key, loader);
}

export function getDomainPort<K extends keyof DomainPortsMap>(
  key: K,
): DomainPortsMap[K] | null {
  return (portInstances.get(key) as DomainPortsMap[K] | undefined) ?? null;
}

export async function resolveDomainPort<K extends keyof DomainPortsMap>(
  key: K,
): Promise<DomainPortsMap[K] | null> {
  const existing = getDomainPort(key);
  if (existing) return existing;

  const inFlight = pendingResolutions.get(key);
  if (inFlight) {
    return (await inFlight) as DomainPortsMap[K] | null;
  }

  const run = (async () => {
    try {
      const custom = customLoaders.get(key);
      if (custom) {
        const impl = await custom();
        if (impl) {
          portInstances.set(key, impl);
          return impl as DomainPortsMap[K];
        }
      }
      await DEFAULT_LOADERS[key]();
      return getDomainPort(key);
    } finally {
      pendingResolutions.delete(key);
    }
  })();

  pendingResolutions.set(key, run);
  return run;
}
