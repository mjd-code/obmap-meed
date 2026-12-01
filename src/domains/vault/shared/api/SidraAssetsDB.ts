/**
 * SidraAssetsDB — Virtual `.sidra/` bundle store backed by IndexedDB (`SidraAssetsDB`)
 * with deterministic in-memory fallback for headless/JSDOM test environments (ADR-0019).
 */

import { SIDRA_STORAGE_KEYS } from '@/global/utils/storageKeyMigrator';

const DB_NAME = SIDRA_STORAGE_KEYS.IDB_ASSETS_DB;
const DB_VERSION = 2;
const STORE_NAME = 'assets';
const PLUGIN_KV_STORE = 'plugin_kv';

export interface PluginKvRecord {
  key: string;
  vaultId: string;
  pluginId: string;
  data: Record<string, unknown>;
  updatedAt: number;
}

export interface LearnerNodeProgress {
  status: 'locked' | 'available' | 'mastered';
  masteredAt?: string;
  quizAnswerIndex?: number;
}

export type VaultLearnerProgressMap = Record<string, LearnerNodeProgress>;

export interface SidraAssetRecord {
  key: string;
  vaultId: string;
  path: string;
  kind: 'text' | 'binary';
  text?: string;
  bytes?: Uint8Array;
  mimeType?: string;
  sha256?: string;
  updatedAt: number;
}

/** Normalizes and validates a relative path inside `.sidra/`, preventing path traversal. */
export function sanitizeBundleRelPath(rawPath: string): string {
  const normalized = String(rawPath ?? '')
    .replace(/\\/g, '/')
    .trim();

  if (!normalized || normalized.startsWith('/')) {
    throw new Error(`Invalid bundle relative path: "${rawPath}"`);
  }

  let stripped = normalized.replace(/^\.\/+/, '');
  if (stripped === '.sidra' || stripped === '.sidra/') {
    throw new Error(`Invalid bundle relative path: "${rawPath}"`);
  }
  if (stripped.startsWith('.sidra/')) {
    stripped = stripped.slice('.sidra/'.length);
  }

  const segments = stripped.split('/').filter((s) => s.length > 0 && s !== '.');
  if (segments.length === 0 || segments.some((seg) => seg === '..')) {
    throw new Error(`Unsafe bundle path traversal rejected: "${rawPath}"`);
  }

  return segments.join('/');
}

/** Computes a SHA-256 hex digest using WebCrypto with a deterministic fallback if unavailable. */
export async function computeSha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes =
    typeof data === 'string' ? new TextEncoder().encode(data) : data;

  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Deterministic 64-hex fallback only when WebCrypto SubtleCrypto is absent in test sandboxes.
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(4);
}

function makeKey(vaultId: string, relPath: string): string {
  if (!vaultId || !vaultId.trim()) {
    throw new Error('vaultId is required for SidraAssetsDB');
  }
  return `${vaultId}::${sanitizeBundleRelPath(relPath)}`;
}

function makePluginKvKey(vaultId: string, pluginId: string): string {
  const cleanVault = String(vaultId || 'local-default').trim();
  const cleanPlugin = String(pluginId || '').trim();
  if (!cleanPlugin) {
    throw new Error('pluginId is required for SidraAssetsDB plugin_kv');
  }
  return `${cleanVault}::${cleanPlugin}`;
}

function cloneRecord(record: SidraAssetRecord): SidraAssetRecord {
  return {
    ...record,
    bytes: record.bytes ? new Uint8Array(record.bytes) : undefined,
  };
}

function clonePluginKvRecord(record: PluginKvRecord): PluginKvRecord {
  return {
    ...record,
    data: structuredClone(record.data ?? {}),
  };
}

export class SidraAssetsDB {
  private db: IDBDatabase | null = null;
  private opening: Promise<IDBDatabase | null> | null = null;
  private memoryStore = new Map<string, SidraAssetRecord>();
  private pluginKvMemory = new Map<string, PluginKvRecord>();
  private pendingPluginKvWrites: Promise<void> = Promise.resolve();

  private open(): Promise<IDBDatabase | null> {
    if (this.db) return Promise.resolve(this.db);
    if (this.opening) return this.opening;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);

    this.opening = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
            store.createIndex('vaultId', 'vaultId', { unique: false });
          }
          if (!db.objectStoreNames.contains(PLUGIN_KV_STORE)) {
            const kvStore = db.createObjectStore(PLUGIN_KV_STORE, { keyPath: 'key' });
            kvStore.createIndex('vaultId', 'vaultId', { unique: false });
            kvStore.createIndex('pluginId', 'pluginId', { unique: false });
          }
        };
        request.onsuccess = () => {
          this.db = request.result;
          resolve(this.db);
        };
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.opening;
  }

  private async putRecord(record: SidraAssetRecord): Promise<void> {
    this.memoryStore.set(record.key, cloneRecord(record));
    const db = await this.open();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(cloneRecord(record));
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async writeText(
    vaultId: string,
    relPath: string,
    text: string,
    mimeType = 'application/json',
  ): Promise<SidraAssetRecord> {
    const cleanPath = sanitizeBundleRelPath(relPath);
    const key = makeKey(vaultId, cleanPath);
    const sha256 = await computeSha256Hex(text);
    const record: SidraAssetRecord = {
      key,
      vaultId,
      path: cleanPath,
      kind: 'text',
      text,
      mimeType,
      sha256,
      updatedAt: Date.now(),
    };
    await this.putRecord(record);
    return cloneRecord(record);
  }

  async writeBinary(
    vaultId: string,
    relPath: string,
    bytes: Uint8Array,
    mimeType = 'application/octet-stream',
    sha256?: string,
  ): Promise<SidraAssetRecord> {
    const cleanPath = sanitizeBundleRelPath(relPath);
    const key = makeKey(vaultId, cleanPath);
    const digest = sha256 ?? (await computeSha256Hex(bytes));
    const record: SidraAssetRecord = {
      key,
      vaultId,
      path: cleanPath,
      kind: 'binary',
      bytes: new Uint8Array(bytes),
      mimeType,
      sha256: digest,
      updatedAt: Date.now(),
    };
    await this.putRecord(record);
    return cloneRecord(record);
  }

  async readEntry(vaultId: string, relPath: string): Promise<SidraAssetRecord | null> {
    const key = makeKey(vaultId, relPath);
    const db = await this.open();
    if (db) {
      const fromIdb = await new Promise<SidraAssetRecord | null>((resolve) => {
        try {
          const tx = db.transaction([STORE_NAME], 'readonly');
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => resolve((req.result as SidraAssetRecord | undefined) ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (fromIdb) {
        const cloned = cloneRecord(fromIdb);
        this.memoryStore.set(key, cloned);
        return cloneRecord(cloned);
      }
    }

    const mem = this.memoryStore.get(key);
    return mem ? cloneRecord(mem) : null;
  }

  async readText(vaultId: string, relPath: string): Promise<string | null> {
    const entry = await this.readEntry(vaultId, relPath);
    if (!entry) return null;
    if (entry.kind === 'text') return entry.text ?? null;
    return entry.bytes ? new TextDecoder().decode(entry.bytes) : null;
  }

  async readBinary(vaultId: string, relPath: string): Promise<Uint8Array | null> {
    const entry = await this.readEntry(vaultId, relPath);
    if (!entry) return null;
    if (entry.kind === 'binary') return entry.bytes ? new Uint8Array(entry.bytes) : null;
    return entry.text !== undefined ? new TextEncoder().encode(entry.text) : null;
  }

  async listEntries(vaultId: string, prefix?: string): Promise<SidraAssetRecord[]> {
    const cleanPrefix = prefix ? sanitizeBundleRelPath(prefix) : undefined;
    const byKey = new Map<string, SidraAssetRecord>();

    for (const [k, rec] of this.memoryStore.entries()) {
      if (rec.vaultId === vaultId) {
        byKey.set(k, cloneRecord(rec));
      }
    }

    const db = await this.open();
    if (db) {
      const idbList = await new Promise<SidraAssetRecord[]>((resolve) => {
        try {
          const tx = db.transaction([STORE_NAME], 'readonly');
          const idx = tx.objectStore(STORE_NAME).index('vaultId');
          const req = idx.getAll(IDBKeyRange.only(vaultId));
          req.onsuccess = () => resolve((req.result as SidraAssetRecord[] | undefined) ?? []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
      for (const rec of idbList) {
        byKey.set(rec.key, cloneRecord(rec));
        this.memoryStore.set(rec.key, cloneRecord(rec));
      }
    }

    const results = Array.from(byKey.values()).filter((rec) =>
      cleanPrefix ? rec.path === cleanPrefix || rec.path.startsWith(`${cleanPrefix}/`) : true,
    );
    results.sort((a, b) => a.path.localeCompare(b.path));
    return results;
  }

  async deleteEntry(vaultId: string, relPath: string): Promise<void> {
    const key = makeKey(vaultId, relPath);
    this.memoryStore.delete(key);

    const db = await this.open();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_NAME], 'readwrite');
        const req = tx.objectStore(STORE_NAME).delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async persistPluginKvRecord(record: PluginKvRecord): Promise<void> {
    const db = await this.open();
    if (!db || !db.objectStoreNames.contains(PLUGIN_KV_STORE)) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([PLUGIN_KV_STORE], 'readwrite');
        const req = tx.objectStore(PLUGIN_KV_STORE).put(clonePluginKvRecord(record));
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  /** Synchronous read from Scope C `plugin_kv` memory mirror (hydrated per vault on load). */
  getPluginKvSync(vaultId: string, pluginId: string): Record<string, unknown> {
    const key = makePluginKvKey(vaultId, pluginId);
    const rec = this.pluginKvMemory.get(key);
    return rec ? structuredClone(rec.data) : {};
  }

  /** Synchronous write to Scope C `plugin_kv` memory mirror + queued IndexedDB persistence. */
  setPluginKvSync(vaultId: string, pluginId: string, data: Record<string, unknown>): void {
    const cleanVault = String(vaultId || 'local-default').trim();
    const key = makePluginKvKey(cleanVault, pluginId);
    const record: PluginKvRecord = {
      key,
      vaultId: cleanVault,
      pluginId,
      data: structuredClone(data ?? {}),
      updatedAt: Date.now(),
    };
    this.pluginKvMemory.set(key, clonePluginKvRecord(record));
    this.pendingPluginKvWrites = this.pendingPluginKvWrites
      .then(() => this.persistPluginKvRecord(record))
      .catch(() => {});
  }

  /** Read isolated Study Mode `learner_progress` map for a vault (Scope C, never touches `.md` files). */
  getLearnerProgressSync(vaultId: string): VaultLearnerProgressMap {
    const raw = this.getPluginKvSync(vaultId || 'local-default', 'learner_progress');
    return (raw ?? {}) as unknown as VaultLearnerProgressMap;
  }

  /** Update a single node's mastery status in `learner_progress` (Scope C, zero `.md` mutation). */
  setLearnerNodeProgressSync(
    vaultId: string,
    nodeId: string,
    progress: LearnerNodeProgress,
  ): VaultLearnerProgressMap {
    const cleanVault = String(vaultId || 'local-default').trim();
    const current = this.getLearnerProgressSync(cleanVault);
    const next: VaultLearnerProgressMap = {
      ...current,
      [nodeId]: { ...progress },
    };
    this.setPluginKvSync(cleanVault, 'learner_progress', next as unknown as Record<string, unknown>);
    return next;
  }

  /** Clear `learner_progress` for a vault. */
  clearLearnerProgressSync(vaultId: string): void {
    this.setPluginKvSync(vaultId || 'local-default', 'learner_progress', {});
  }

  async readPluginKv(vaultId: string, pluginId: string): Promise<Record<string, unknown>> {
    const cleanVault = String(vaultId || 'local-default').trim();
    const key = makePluginKvKey(cleanVault, pluginId);
    const db = await this.open();
    if (db && db.objectStoreNames.contains(PLUGIN_KV_STORE)) {
      const fromIdb = await new Promise<PluginKvRecord | null>((resolve) => {
        try {
          const tx = db.transaction([PLUGIN_KV_STORE], 'readonly');
          const req = tx.objectStore(PLUGIN_KV_STORE).get(key);
          req.onsuccess = () => resolve((req.result as PluginKvRecord | undefined) ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (fromIdb) {
        const cloned = clonePluginKvRecord(fromIdb);
        this.pluginKvMemory.set(key, cloned);
        return structuredClone(cloned.data);
      }
    }
    const mem = this.pluginKvMemory.get(key);
    return mem ? structuredClone(mem.data) : {};
  }

  async writePluginKv(
    vaultId: string,
    pluginId: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    this.setPluginKvSync(vaultId, pluginId, data);
    await this.pendingPluginKvWrites;
  }

  async listPluginKvForVault(vaultId: string): Promise<PluginKvRecord[]> {
    const cleanVault = String(vaultId || 'local-default').trim();
    const byKey = new Map<string, PluginKvRecord>();

    for (const [k, rec] of this.pluginKvMemory.entries()) {
      if (rec.vaultId === cleanVault) {
        byKey.set(k, clonePluginKvRecord(rec));
      }
    }

    const db = await this.open();
    if (db && db.objectStoreNames.contains(PLUGIN_KV_STORE)) {
      const idbList = await new Promise<PluginKvRecord[]>((resolve) => {
        try {
          const tx = db.transaction([PLUGIN_KV_STORE], 'readonly');
          const idx = tx.objectStore(PLUGIN_KV_STORE).index('vaultId');
          const req = idx.getAll(IDBKeyRange.only(cleanVault));
          req.onsuccess = () => resolve((req.result as PluginKvRecord[] | undefined) ?? []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
      for (const rec of idbList) {
        const cloned = clonePluginKvRecord(rec);
        byKey.set(rec.key, cloned);
        this.pluginKvMemory.set(rec.key, clonePluginKvRecord(cloned));
      }
    }

    return Array.from(byKey.values()).sort((a, b) => a.pluginId.localeCompare(b.pluginId));
  }

  async hydratePluginKvForVault(vaultId: string): Promise<void> {
    await this.listPluginKvForVault(vaultId);
  }

  async deletePluginKv(vaultId: string, pluginId?: string): Promise<void> {
    const cleanVault = String(vaultId || 'local-default').trim();
    if (pluginId) {
      const key = makePluginKvKey(cleanVault, pluginId);
      this.pluginKvMemory.delete(key);
      const db = await this.open();
      if (!db || !db.objectStoreNames.contains(PLUGIN_KV_STORE)) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction([PLUGIN_KV_STORE], 'readwrite');
          const req = tx.objectStore(PLUGIN_KV_STORE).delete(key);
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      return;
    }

    const entries = await this.listPluginKvForVault(cleanVault);
    for (const entry of entries) {
      this.pluginKvMemory.delete(entry.key);
    }
    const db = await this.open();
    if (!db || !db.objectStoreNames.contains(PLUGIN_KV_STORE)) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([PLUGIN_KV_STORE], 'readwrite');
        const store = tx.objectStore(PLUGIN_KV_STORE);
        for (const entry of entries) {
          store.delete(entry.key);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async flushPluginKv(): Promise<void> {
    await this.pendingPluginKvWrites;
  }

  async deleteVault(vaultId: string): Promise<void> {
    const entries = await this.listEntries(vaultId);
    for (const entry of entries) {
      await this.deleteEntry(vaultId, entry.path);
    }
    await this.deletePluginKv(vaultId);
  }

  async clearAll(): Promise<void> {
    this.memoryStore.clear();
    this.pluginKvMemory.clear();
    const db = await this.open();
    if (!db) return;

    const stores = [STORE_NAME, PLUGIN_KV_STORE].filter((name) =>
      db.objectStoreNames.contains(name),
    );
    if (stores.length === 0) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(stores, 'readwrite');
        for (const name of stores) {
          tx.objectStore(name).clear();
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export const sidraAssetsDB = new SidraAssetsDB();

export const DERIVED_MEDIA_INDEX_PLUGIN_ID = 'derived_media_index';

export interface DerivedMediaChapterEntry {
  id: string;
  title: string;
  href: string;
  cfi: string;
}

export interface DerivedMediaIndexEntry {
  nodeId: string;
  mediaName: string;
  mediaType: 'image' | 'audio' | 'video' | 'pdf' | 'epub';
  mimeType?: string;
  sha256?: string;
  storagePath?: string;
  companionNoteId?: string;
  pageCount?: number;
  durationSec?: number;
  chapterCount?: number;
  chapters?: DerivedMediaChapterEntry[];
  extractedTextExcerpt?: string;
  indexedAt: string;
}

/**
 * Layer 4 Scope C derived index (`SidraAssetsDB.plugin_kv`), kept strictly
 * outside `.sidra/config.json` (Scope B) and raw `.md` files.
 */
export function getDerivedMediaIndexSync(
  vaultId: string,
): Record<string, DerivedMediaIndexEntry> {
  const raw = sidraAssetsDB.getPluginKvSync(vaultId, DERIVED_MEDIA_INDEX_PLUGIN_ID);
  const result: Record<string, DerivedMediaIndexEntry> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value && typeof value === 'object' && 'nodeId' in value) {
      result[key] = value as DerivedMediaIndexEntry;
    }
  }
  return result;
}

export function upsertDerivedMediaIndexEntry(
  vaultId: string,
  entry: DerivedMediaIndexEntry,
): DerivedMediaIndexEntry {
  const existing = getDerivedMediaIndexSync(vaultId);
  const nextEntry: DerivedMediaIndexEntry = {
    ...existing[entry.nodeId],
    ...entry,
    indexedAt: entry.indexedAt || new Date().toISOString(),
  };
  sidraAssetsDB.setPluginKvSync(vaultId, DERIVED_MEDIA_INDEX_PLUGIN_ID, {
    ...existing,
    [entry.nodeId]: nextEntry,
  });
  return nextEntry;
}

export function searchDerivedMediaIndexSync(
  vaultId: string,
  query: string,
): DerivedMediaIndexEntry[] {
  const needle = query.trim().toLowerCase();
  const entries = Object.values(getDerivedMediaIndexSync(vaultId));
  if (!needle) return entries;
  return entries.filter((entry) => {
    if (entry.mediaName.toLowerCase().includes(needle)) return true;
    if (entry.extractedTextExcerpt?.toLowerCase().includes(needle)) return true;
    return Boolean(entry.chapters?.some((ch) => ch.title.toLowerCase().includes(needle)));
  });
}

import type {
  CardReviewSchedule,
  QuickRecallRating,
  RecallCard,
} from '@/domains/workspace/shared/utils/spacedRepetitionEngine';
import { scheduleNextReview } from '@/domains/workspace/shared/utils/spacedRepetitionEngine';

export function removeDerivedMediaIndexEntry(vaultId: string, nodeId: string): void {
  const existing = getDerivedMediaIndexSync(vaultId);
  if (!(nodeId in existing)) return;
  const next = { ...existing };
  delete next[nodeId];
  sidraAssetsDB.setPluginKvSync(vaultId, DERIVED_MEDIA_INDEX_PLUGIN_ID, next);
}

export const SPACED_REPETITION_PLUGIN_ID = 'spaced_repetition_state';

export interface SpacedRepetitionVaultState {
  schedules: Record<string, CardReviewSchedule>;
  updatedAt: string;
}

/**
 * Scope C spaced-repetition scheduler state (`SidraAssetsDB.plugin_kv`),
 * guaranteeing zero mutations inside `.md` notes or Scope B `.sidra/config.json`.
 */
export function getSpacedRepetitionStateSync(vaultId: string): SpacedRepetitionVaultState {
  const raw = sidraAssetsDB.getPluginKvSync(vaultId, SPACED_REPETITION_PLUGIN_ID);
  const rawSchedules = raw?.schedules;
  const schedules: Record<string, CardReviewSchedule> = {};
  if (rawSchedules && typeof rawSchedules === 'object') {
    for (const [cardId, entry] of Object.entries(rawSchedules as Record<string, unknown>)) {
      if (entry && typeof entry === 'object' && 'cardId' in entry && 'dueAt' in entry) {
        schedules[cardId] = entry as CardReviewSchedule;
      }
    }
  }
  return {
    schedules,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function getNodeRecallSchedulesSync(
  vaultId: string,
  nodeId: string,
): CardReviewSchedule[] {
  const { schedules } = getSpacedRepetitionStateSync(vaultId);
  return Object.values(schedules).filter((entry) => entry.nodeId === nodeId);
}

import type { ForkUpstreamLineage } from '@/domains/vcs/shared/utils/upstreamSyncEngine';

export function recordQuickRecallReviewSync(
  vaultId: string,
  card: Pick<RecallCard, 'id' | 'nodeId'>,
  rating: QuickRecallRating,
  now: Date = new Date(),
): CardReviewSchedule {
  const current = getSpacedRepetitionStateSync(vaultId);
  const nextSchedule = scheduleNextReview(current.schedules[card.id], rating, card, now);
  sidraAssetsDB.setPluginKvSync(vaultId, SPACED_REPETITION_PLUGIN_ID, {
    schedules: {
      ...current.schedules,
      [card.id]: nextSchedule,
    },
    updatedAt: now.toISOString(),
  });
  return nextSchedule;
}

export const UPSTREAM_SYNC_PLUGIN_ID = 'vault_fork_lineage';

/**
 * Scope C fork & upstream-sync lineage (`SidraAssetsDB.plugin_kv`), keeping
 * base snapshots and sync timestamps strictly isolated from Scope A and `.md`.
 */
export function getVaultForkLineageSync(vaultId: string): ForkUpstreamLineage | null {
  const raw = sidraAssetsDB.getPluginKvSync(vaultId, UPSTREAM_SYNC_PLUGIN_ID);
  if (!raw || typeof raw !== 'object' || typeof raw.forkedVaultId !== 'string') {
    return null;
  }
  return raw as unknown as ForkUpstreamLineage;
}

export function saveVaultForkLineageSync(
  vaultId: string,
  lineage: ForkUpstreamLineage,
): ForkUpstreamLineage {
  sidraAssetsDB.setPluginKvSync(
    vaultId,
    UPSTREAM_SYNC_PLUGIN_ID,
    lineage as unknown as Record<string, unknown>,
  );
  return lineage;
}

export function updateVaultForkLineageSync(
  vaultId: string,
  patch: Partial<ForkUpstreamLineage>,
): ForkUpstreamLineage | null {
  const current = getVaultForkLineageSync(vaultId);
  if (!current) return null;
  const next: ForkUpstreamLineage = { ...current, ...patch };
  return saveVaultForkLineageSync(vaultId, next);
}

export function detachVaultForkLineageSync(
  vaultId: string,
  nowIso: string = new Date().toISOString(),
): ForkUpstreamLineage | null {
  return updateVaultForkLineageSync(vaultId, { detachedAt: nowIso });
}
