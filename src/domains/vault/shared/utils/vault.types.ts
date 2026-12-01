/**
 * Vault Types - Shared type definitions for vault system
 *
 * A vault has two independent settings:
 * - location: where the notes physically live ('folder' on disk, or 'cloud')
 * - cloudSync: whether the vault is mirrored to the user's cloud account
 *
 * So a folder vault can sync to the cloud, and a cloud vault can be attached
 * to a folder on disk.
 */

import type { GraphService } from '@/domains/graph/shared/api/GraphService';
import type { GraphNode, GraphLink } from '@/domains/graph/shared/api/RelationshipMapper';
import type { VaultHistory, HistoryState } from '@/domains/vault/shared/api/VaultHistory';
import type { FileSystemService } from '@/domains/vault/shared/api/FileSystemService';

export interface Vault {
  id: string;
  name: string;
  /** Where the notes physically live. */
  location: VaultLocation;
  /** Mirrored to the user's cloud account. */
  cloudSync: boolean;
  /** Legacy shape kept for older UI props: folder vaults are 'local-folder'. */
  type: 'in-memory' | 'local-folder';
  cloudId?: string;
  graphService: GraphService;
  history: VaultHistory;
  persistenceService?: FileSystemService;
  directoryHandle?: FileSystemDirectoryHandle;
  createdAt: number;
  lastModified: number;
  graphConfig?: VaultGraphConfig | null;
  backupConfig?: BackupConfig | null;
  settings?: Record<string, unknown>;
  workspaceLayout?: unknown;
}

export type VaultLocation = 'folder' | 'cloud';

export interface VaultMetadata {
  id: string;
  name: string;
  location: VaultLocation;
  cloudSync: boolean;
  createdAt: number;
  lastModified: number;
  nodeCount: number;
  linkCount: number;
  cloudId?: string; // UUID from Supabase when synced to cloud
}

export type LegacyVaultMetadataFields = {
  storageStrategy?: LegacyStorageStrategy;
  type?: string;
  location?: VaultLocation;
};

export interface BackupConfig {
  timeIntervalMinutes: number;
  changeThreshold: number;
  maxSnapshots: number;
}

export interface BackupSnapshot {
  id: string;
  vaultId: string;
  timestamp: number;
  nodes: GraphNode[];
  links: GraphLink[];
  nodeCount: number;
  linkCount: number;
  description: string;
}

export interface VaultGraphConfig {
  nodes?: unknown;
  links?: unknown;
  topology?: unknown;
  forces?: unknown;
  schema?: unknown;
  [key: string]: unknown;
}

/** Vault identity snapshot inside `.sidra/` bundle metadata. */
export interface VaultConfigIdentity {
  id: string;
  name: string;
  createdAt: number;
  cloudSync: boolean;
  cloudId?: string;
}

/** Derived, read-never config snapshot for one vault. */
export interface VaultConfigSnapshot {
  vault: VaultConfigIdentity;
  settings: Record<string, unknown>;
  graph: VaultGraphConfig | null;
  workspace: unknown | null;
  backup?: BackupConfig | null;
}

export interface VaultData {
  metadata: VaultMetadata & LegacyVaultMetadataFields;
  graphData: {
    nodes: GraphNode[];
    links: GraphLink[];
  };
  history: {
    past: HistoryState[];
    future: HistoryState[];
  };
  graphConfig?: VaultGraphConfig;
  backupConfig?: BackupConfig;
  settings?: Record<string, unknown>;
  workspaceLayout?: unknown;
}

export const VAULT_LOCATION_LABELS: Record<VaultLocation, string> = {
  folder: 'Folder on this computer',
  cloud: 'Cloud vault',
};

export const VAULT_LOCATION_DESCRIPTIONS: Record<VaultLocation, string> = {
  folder: 'Notes are Markdown files inside a folder you choose',
  cloud: 'Notes live in your account and follow you across devices',
};

/** Legacy storage strategy values, migrated on load. */
export type LegacyStorageStrategy = 'memory' | 'cloud' | 'filesystem';

export function migrateLegacyStrategy(
  strategy: LegacyStorageStrategy | undefined,
  legacyType: string | undefined
): { location: VaultLocation; cloudSync: boolean } {
  if (strategy === 'filesystem' || legacyType === 'local-folder') {
    return { location: 'folder', cloudSync: false };
  }
  if (strategy === 'cloud') {
    return { location: 'cloud', cloudSync: true };
  }
  // Browser-memory vaults become cloud-backed vaults; content is preserved.
  return { location: 'cloud', cloudSync: true };
}
