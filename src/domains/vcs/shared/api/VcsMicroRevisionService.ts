/**
 * Pengelola Micro-Revision Lokal (IndexedDB - P1 & P6) + Notion-Style Session Grouping.
 * - Menyimpan snapshot otomatis saat pengguna / agen AI menyunting catatan.
 * - Smart Session Grouping (default 5 menit) agar timeline rapi & storage hemat.
 * - Garbage Collection berbasis TTL retensi (6 / 14 / 30 hari).
 * - Menyediakan fallback memori aman ketika IndexedDB tidak tersedia (unit test / private mode).
 */

import { openVcsDb, VCS_STORES, withVcsTx } from '@/domains/vcs/shared/api/vcsIndexedDb';
import type {
  LocalMicroRevision,
  NoteHistoryPolicy,
  VcsAuthorType,
  VcsDiffStats,
} from '@/domains/vcs/shared/utils/vcs.types';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLICY_PREFIX = 'sidra-note-history-policy:';

export const DEFAULT_NOTE_HISTORY_POLICY: NoteHistoryPolicy = {
  groupingWindowMin: 5,
  retentionDays: 6,
  trackAiSeparately: true,
};

const memoryRevisionFallback = new Map<string, LocalMicroRevision[]>();

function memoryKey(vaultId: string, noteId: string): string {
  return `${vaultId}::${noteId}`;
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function getNoteHistoryPolicy(vaultId: string): NoteHistoryPolicy {
  if (typeof window === 'undefined') return DEFAULT_NOTE_HISTORY_POLICY;
  try {
    const raw = window.localStorage.getItem(`${POLICY_PREFIX}${vaultId}`);
    if (!raw) return DEFAULT_NOTE_HISTORY_POLICY;
    const parsed = JSON.parse(raw) as Partial<NoteHistoryPolicy>;
    const groupingWindowMin =
      parsed.groupingWindowMin === 5 || parsed.groupingWindowMin === 10 || parsed.groupingWindowMin === 15
        ? parsed.groupingWindowMin
        : DEFAULT_NOTE_HISTORY_POLICY.groupingWindowMin;
    const retentionDays =
      parsed.retentionDays === 6 || parsed.retentionDays === 14 || parsed.retentionDays === 30
        ? parsed.retentionDays
        : DEFAULT_NOTE_HISTORY_POLICY.retentionDays;
    return {
      groupingWindowMin,
      retentionDays,
      trackAiSeparately:
        typeof parsed.trackAiSeparately === 'boolean'
          ? parsed.trackAiSeparately
          : DEFAULT_NOTE_HISTORY_POLICY.trackAiSeparately,
    };
  } catch {
    return DEFAULT_NOTE_HISTORY_POLICY;
  }
}

export function saveNoteHistoryPolicy(vaultId: string, patch: Partial<NoteHistoryPolicy>): NoteHistoryPolicy {
  const next: NoteHistoryPolicy = {
    ...getNoteHistoryPolicy(vaultId),
    ...patch,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${POLICY_PREFIX}${vaultId}`, JSON.stringify(next));
    } catch {
      // Ignore restricted storage mode
    }
  }
  return next;
}

export interface SaveRevisionParams {
  vaultId: string;
  branchId: string;
  noteId: string;
  path: string;
  title: string;
  content: string;
  authorName?: string;
  authorType?: VcsAuthorType;
  summary?: string;
  diffStats?: VcsDiffStats;
  isExplicit?: boolean;
  isRestoreBackup?: boolean;
  syncedCloudId?: string | null;
  timestamp?: number;
}

export class VcsMicroRevisionService {
  /**
   * Menyimpan micro-revision lokal baru tanpa pengelompokan (explicit / low-level).
   */
  static async saveRevision(params: SaveRevisionParams): Promise<LocalMicroRevision> {
    const now = params.timestamp ?? Date.now();
    const policy = getNoteHistoryPolicy(params.vaultId);
    const revision: LocalMicroRevision = {
      id: `rev_${params.noteId}_${now}_${Math.random().toString(36).substring(2, 7)}`,
      vaultId: params.vaultId,
      branchId: params.branchId,
      noteId: params.noteId,
      path: params.path,
      title: params.title,
      content: params.content,
      timestamp: now,
      expiresAt: now + policy.retentionDays * DAY_MS,
      authorName: params.authorName ?? 'You',
      authorType: params.authorType ?? 'user',
      summary: params.summary,
      diffStats: params.diffStats,
      isExplicit: Boolean(params.isExplicit),
      isRestoreBackup: Boolean(params.isRestoreBackup),
      syncedCloudId: params.syncedCloudId ?? null,
    };

    if (!hasIndexedDb()) {
      const key = memoryKey(params.vaultId, params.noteId);
      const list = [revision, ...(memoryRevisionFallback.get(key) ?? [])];
      memoryRevisionFallback.set(key, list);
      return revision;
    }

    await withVcsTx(VCS_STORES.MICRO_REVISIONS, 'readwrite', (store) => {
      store.put(revision);
    });

    return revision;
  }

  /**
   * Smart Session Grouping ala Notion:
   * - Jika revisi terakhir untuk catatan ini < jendela grouping (default 5 menit),
   *   berasal dari authorType & authorName yang sama, bukan explicit/restore backup,
   *   dan tidak ada perubahan properti YAML baru, perbarui revisi sesi terakhir tersebut.
   * - Perubahan oleh AI Agent (jika trackAiSeparately aktif), backup restore, atau
   *   checkpoint eksplisit selalu membuat entri timeline baru.
   */
  static async saveGroupedRevision(
    params: SaveRevisionParams & { groupingWindowMs?: number },
  ): Promise<LocalMicroRevision> {
    const now = params.timestamp ?? Date.now();
    const policy = getNoteHistoryPolicy(params.vaultId);
    const windowMs = params.groupingWindowMs ?? policy.groupingWindowMin * 60 * 1000;
    const authorType: VcsAuthorType = params.authorType ?? 'user';
    const authorName = params.authorName ?? (authorType === 'ai_agent' ? 'Sidra AI' : 'You');

    const existing = await this.getNoteRevisions(params.vaultId, params.noteId);
    const latest = existing[0];

    // Hindari duplikasi konten identik kecuali checkpoint eksplisit atau restore backup
    if (latest && latest.content === params.content && latest.title === params.title && !params.isExplicit && !params.isRestoreBackup) {
      return latest;
    }

    const canGroupWithLatest =
      Boolean(latest) &&
      !params.isExplicit &&
      !params.isRestoreBackup &&
      !latest.isExplicit &&
      !latest.isRestoreBackup &&
      !(policy.trackAiSeparately && authorType === 'ai_agent') &&
      (latest.authorType ?? 'user') === authorType &&
      (latest.authorName ?? 'You') === authorName &&
      !(params.diffStats?.propertyChanges && params.diffStats.propertyChanges > 0) &&
      now - latest.timestamp <= windowMs;

    if (canGroupWithLatest && latest) {
      const updated: LocalMicroRevision = {
        ...latest,
        path: params.path,
        title: params.title,
        content: params.content,
        timestamp: now,
        expiresAt: now + policy.retentionDays * DAY_MS,
        summary: params.summary ?? latest.summary,
        diffStats: params.diffStats ?? latest.diffStats,
      };
      if (!hasIndexedDb()) {
        const key = memoryKey(params.vaultId, params.noteId);
        const list = (memoryRevisionFallback.get(key) ?? []).map((item) =>
          item.id === updated.id ? updated : item,
        );
        memoryRevisionFallback.set(key, list);
        return updated;
      }
      await withVcsTx(VCS_STORES.MICRO_REVISIONS, 'readwrite', (store) => {
        store.put(updated);
      });
      return updated;
    }

    return this.saveRevision({ ...params, authorName, authorType, timestamp: now });
  }

  /**
   * Mengambil riwayat micro-revisi sebuah catatan secara kronologis terbalik (terbaru dulu).
   */
  static async getNoteRevisions(vaultId: string, noteId: string): Promise<LocalMicroRevision[]> {
    if (!hasIndexedDb()) {
      const list = [...(memoryRevisionFallback.get(memoryKey(vaultId, noteId)) ?? [])];
      return list.sort((a, b) => b.timestamp - a.timestamp);
    }

    const db = await openVcsDb();
    return new Promise<LocalMicroRevision[]>((resolve, reject) => {
      const tx = db.transaction(VCS_STORES.MICRO_REVISIONS, 'readonly');
      const store = tx.objectStore(VCS_STORES.MICRO_REVISIONS);
      const index = store.index('by_note');
      const range = IDBKeyRange.only([vaultId, noteId]);
      const request = index.getAll(range);

      request.onsuccess = () => {
        const results = (request.result as LocalMicroRevision[]) || [];
        results.sort((a, b) => b.timestamp - a.timestamp);
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Menjalankan Garbage Collection (GC): Menghapus seluruh revisi yang telah kedaluwarsa.
   */
  static async pruneExpiredRevisions(): Promise<number> {
    const now = Date.now();
    if (!hasIndexedDb()) {
      let deleted = 0;
      for (const [key, list] of memoryRevisionFallback.entries()) {
        const kept = list.filter((r) => r.expiresAt > now);
        deleted += list.length - kept.length;
        memoryRevisionFallback.set(key, kept);
      }
      return deleted;
    }

    const db = await openVcsDb();
    return new Promise<number>((resolve, reject) => {
      const tx = db.transaction(VCS_STORES.MICRO_REVISIONS, 'readwrite');
      const store = tx.objectStore(VCS_STORES.MICRO_REVISIONS);
      const index = store.index('by_expires');
      const range = IDBKeyRange.upperBound(now);
      const request = index.openCursor(range);
      let deletedCount = 0;

      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          cursor.delete();
          deletedCount++;
          cursor.continue();
        } else {
          resolve(deletedCount);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Squash/Prune: Membersihkan semua micro-revision untuk dokumen tertentu.
   */
  static async squashRevisionsForNote(vaultId: string, noteId: string): Promise<number> {
    if (!hasIndexedDb()) {
      const key = memoryKey(vaultId, noteId);
      const count = (memoryRevisionFallback.get(key) ?? []).length;
      memoryRevisionFallback.delete(key);
      return count;
    }

    const db = await openVcsDb();
    return new Promise<number>((resolve, reject) => {
      const tx = db.transaction(VCS_STORES.MICRO_REVISIONS, 'readwrite');
      const store = tx.objectStore(VCS_STORES.MICRO_REVISIONS);
      const index = store.index('by_note');
      const range = IDBKeyRange.only([vaultId, noteId]);
      const request = index.openCursor(range);
      let deletedCount = 0;

      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          cursor.delete();
          deletedCount++;
          cursor.continue();
        } else {
          resolve(deletedCount);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /** Helper khusus pengujian untuk membersihkan fallback memori antar test. */
  static clearMemoryFallbackForTests(): void {
    memoryRevisionFallback.clear();
  }
}
