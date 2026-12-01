/**
 * Universal Font Engine — Offline core `.woff2` catalog, binary magic-bytes validator,
 * SHA-256 content-addressed `.sidra/fonts/` storage, FontFace API loader,
 * private `createSignedUrl` sync helper, and CM6/Canvas2D invalidation bus (ADR-0020).
 */

import { supabase } from '@/global/api/supabaseClient';
import {
  computeSha256Hex,
  sanitizeBundleRelPath,
} from '@/domains/vault/shared/api/SidraAssetsDB';
import { sidraBundleService } from '@/domains/vault/shared/api/SidraBundleService';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import type { ImportedFontRecord } from '@/domains/settings/shared/utils/sidraConfigV4.schema';

export const MAX_FONT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type FontSlotKey = 'ui' | 'prose' | 'heading' | 'mono' | 'graph';

export interface CoreFontCatalogEntry {
  id: string;
  family: string;
  category: 'sans' | 'serif' | 'mono' | 'accessibility';
  assetUrl: string;
  recommendedSlots: FontSlotKey[];
  offlineReady: true;
}

export const CORE_OFFLINE_FONTS: readonly CoreFontCatalogEntry[] = [
  {
    id: 'inter',
    family: 'Inter',
    category: 'sans',
    assetUrl: '/fonts/inter-var.woff2',
    recommendedSlots: ['ui', 'prose', 'graph'],
    offlineReady: true,
  },
  {
    id: 'plus-jakarta-sans',
    family: 'Plus Jakarta Sans',
    category: 'sans',
    assetUrl: '/fonts/plus-jakarta-sans-var.woff2',
    recommendedSlots: ['ui', 'heading', 'graph'],
    offlineReady: true,
  },
  {
    id: 'newsreader',
    family: 'Newsreader',
    category: 'serif',
    assetUrl: '/fonts/newsreader-var.woff2',
    recommendedSlots: ['prose', 'heading'],
    offlineReady: true,
  },
  {
    id: 'source-serif-4',
    family: 'Source Serif 4',
    category: 'serif',
    assetUrl: '/fonts/source-serif-4-var.woff2',
    recommendedSlots: ['prose', 'heading'],
    offlineReady: true,
  },
  {
    id: 'jetbrains-mono',
    family: 'JetBrains Mono',
    category: 'mono',
    assetUrl: '/fonts/jetbrains-mono-var.woff2',
    recommendedSlots: ['mono'],
    offlineReady: true,
  },
  {
    id: 'fira-code',
    family: 'Fira Code',
    category: 'mono',
    assetUrl: '/fonts/fira-code-var.woff2',
    recommendedSlots: ['mono'],
    offlineReady: true,
  },
  {
    id: 'opendyslexic',
    family: 'OpenDyslexic',
    category: 'accessibility',
    assetUrl: '/fonts/opendyslexic-regular.woff2',
    recommendedSlots: ['ui', 'prose', 'heading', 'graph'],
    offlineReady: true,
  },
] as const;

export type FontFormat = 'woff2' | 'ttf' | 'otf';

export type FontValidationResult =
  | { valid: true; format: FontFormat; sizeBytes: number }
  | { valid: false; error: string };

function toUint8Array(input: Uint8Array | ArrayBuffer): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

/** Validates font binary size (`<= 5 MB`) and binary magic bytes (wOF2 / TTF / OTTO). */
export function validateFontBinary(input: Uint8Array | ArrayBuffer): FontValidationResult {
  const bytes = toUint8Array(input);
  if (bytes.byteLength === 0) {
    return { valid: false, error: 'Berkas font kosong (0 byte).' };
  }
  if (bytes.byteLength > MAX_FONT_FILE_BYTES) {
    return { valid: false, error: 'Ukuran berkas font melebihi batas maksimal 5 MB.' };
  }
  if (bytes.byteLength < 4) {
    return { valid: false, error: 'Header biner font tidak lengkap.' };
  }

  const [b0, b1, b2, b3] = [bytes[0], bytes[1], bytes[2], bytes[3]];
  // wOF2 -> 0x77 0x4F 0x46 0x32
  if (b0 === 0x77 && b1 === 0x4f && b2 === 0x46 && b3 === 0x32) {
    return { valid: true, format: 'woff2', sizeBytes: bytes.byteLength };
  }
  // TTF -> 0x00 0x01 0x00 0x00 or 'true' (0x74 0x72 0x75 0x65)
  if (
    (b0 === 0x00 && b1 === 0x01 && b2 === 0x00 && b3 === 0x00) ||
    (b0 === 0x74 && b1 === 0x72 && b2 === 0x75 && b3 === 0x65)
  ) {
    return { valid: true, format: 'ttf', sizeBytes: bytes.byteLength };
  }
  // OTF -> 'OTTO' (0x4F 0x54 0x54 0x4F)
  if (b0 === 0x4f && b1 === 0x54 && b2 === 0x54 && b3 === 0x4f) {
    return { valid: true, format: 'otf', sizeBytes: bytes.byteLength };
  }

  return {
    valid: false,
    error: 'Magic bytes font tidak valid. Hanya berkas asli .woff2, .ttf, atau .otf yang diizinkan.',
  };
}

export function inferFontFamilyFromFilename(fileName: string): string {
  const stem = fileName.replace(/\.(woff2|ttf|otf)$/i, '').replace(/[_-]+/g, ' ').trim();
  if (!stem) return 'Custom Vault Font';
  return stem.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getSlotFontOptions(
  slot: FontSlotKey,
  importedFonts: readonly ImportedFontRecord[] = [],
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (family: string) => {
    const clean = family.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };

  for (const font of CORE_OFFLINE_FONTS) {
    if (font.recommendedSlots.includes(slot) || slot === 'prose') {
      push(font.family);
    }
  }
  for (const imp of importedFonts) {
    push(imp.family);
  }
  push(slot === 'mono' ? 'System Mono' : 'System');
  return out;
}

export async function registerFontFaceInDOM(
  family: string,
  bytes: Uint8Array,
  weight = '400',
  style: 'normal' | 'italic' = 'normal',
): Promise<boolean> {
  if (typeof globalThis.FontFace !== 'function' || typeof document === 'undefined' || !document.fonts) {
    return false;
  }
  try {
    const bufferCopy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const face = new globalThis.FontFace(family, bufferCopy, { weight, style });
    const loaded = await face.load();
    document.fonts.add(loaded);
    return true;
  } catch {
    return false;
  }
}

export interface TypographyInvalidationDetail {
  reason: 'font-imported' | 'font-hydrated' | 'font-removed' | 'slot-updated';
  family?: string;
}

export type TypographyInvalidationListener = (detail: TypographyInvalidationDetail) => void;

export interface ImportLocalFontInput {
  vaultId?: string;
  fileName: string;
  family?: string;
  data: Uint8Array | ArrayBuffer;
  weight?: string;
  style?: 'normal' | 'italic';
  syncPrivate?: boolean;
  dirHandle?: FileSystemDirectoryHandle | null;
}

export class FontEngine {
  private listeners = new Set<TypographyInvalidationListener>();
  private registeredFontKeys = new Set<string>();

  onTypographyInvalidated(listener: TypographyInvalidationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emitTypographyInvalidation(detail: TypographyInvalidationDetail): void {
    for (const listener of this.listeners) {
      try {
        listener(detail);
      } catch (err) {
        console.warn('[FontEngine] Listener error:', err);
      }
    }
  }

  async importLocalFont(input: ImportLocalFontInput): Promise<{
    ok: boolean;
    record?: ImportedFontRecord;
    loadedInDOM?: boolean;
    error?: string;
  }> {
    const bytes = toUint8Array(input.data);
    const validation = validateFontBinary(bytes);
    if (validation.valid === false) {
      return { ok: false, error: validation.error };
    }

    const vaultId = input.vaultId || unifiedConfigEngine.getActiveVaultId();
    const sha256 = await computeSha256Hex(bytes);
    const family = (input.family ?? '').trim() || inferFontFamilyFromFilename(input.fileName);
    const slug = family
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'font';
    const relPath = `fonts/${sha256.slice(0, 16)}-${slug}.${validation.format}`;
    const storedPath = `.sidra/${relPath}`;

    await sidraBundleService.saveBinaryAsset(vaultId, relPath, bytes, undefined, input.dirHandle);

    const record: ImportedFontRecord = {
      id: `${slug}-${sha256.slice(0, 8)}`,
      family,
      file_path: storedPath,
      sha256,
      format: validation.format,
      weight: input.weight || '400',
      style: input.style || 'normal',
      size_bytes: validation.sizeBytes,
      sync_private: Boolean(input.syncPrivate),
    };

    useUserPreferencesStore.getState().updateAppearance((app) => {
      const remaining = app.fonts.imported.filter(
        (f) => f.sha256 !== record.sha256 && f.id !== record.id,
      );
      app.fonts.imported = [...remaining, record];
    });

    const loadedInDOM = await registerFontFaceInDOM(family, bytes, record.weight, record.style);
    if (loadedInDOM) {
      this.registeredFontKeys.add(`${vaultId}:${record.sha256}`);
    }
    this.emitTypographyInvalidation({ reason: 'font-imported', family });
    return { ok: true, record, loadedInDOM };
  }

  async removeImportedFont(
    fontId: string,
    vaultId?: string,
    _dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<boolean> {
    const activeVaultId = vaultId || unifiedConfigEngine.getActiveVaultId();
    const target = useUserPreferencesStore
      .getState()
      .preferences.appearance.fonts.imported.find((f) => f.id === fontId);
    if (!target) return false;

    useUserPreferencesStore.getState().updateAppearance((app) => {
      app.fonts.imported = app.fonts.imported.filter((f) => f.id !== fontId);
      const slots = app.fonts.slots;
      for (const key of ['ui', 'prose', 'heading', 'mono', 'graph'] as const) {
        if (slots[key] === target.family) {
          slots[key] = key === 'heading' ? 'Plus Jakarta Sans' : key === 'mono' ? 'JetBrains Mono' : 'Inter';
        }
      }
    });
    this.registeredFontKeys.delete(`${activeVaultId}:${target.sha256}`);
    this.emitTypographyInvalidation({ reason: 'font-removed', family: target.family });
    return true;
  }

  async hydrateVaultFonts(
    vaultId: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<number> {
    const imported = useUserPreferencesStore.getState().preferences.appearance.fonts.imported;
    let loadedCount = 0;
    for (const record of imported) {
      const cacheKey = `${vaultId}:${record.sha256}`;
      if (this.registeredFontKeys.has(cacheKey)) {
        loadedCount += 1;
        continue;
      }
      const bytes = await sidraBundleService.loadBinaryAsset(vaultId, record.file_path, dirHandle);
      if (bytes) {
        const ok = await registerFontFaceInDOM(record.family, bytes, record.weight, record.style);
        if (ok) this.registeredFontKeys.add(cacheKey);
        loadedCount += 1;
      }
    }
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([document.fonts.ready, Promise.resolve()]);
    }
    if (loadedCount > 0) {
      this.emitTypographyInvalidation({ reason: 'font-hydrated' });
    }
    return loadedCount;
  }

  /** Private bucket signed URL (`vault-media`, Invariant #5 — never uses `getPublicUrl`). */
  async createPrivateFontSignedUrl(
    userId: string,
    vaultId: string,
    fontRecord: Pick<ImportedFontRecord, 'file_path'>,
    expiresInSec = 3600,
  ): Promise<{ signedUrl: string | null; objectPath: string; error?: string }> {
    const relPath = sanitizeBundleRelPath(fontRecord.file_path);
    const objectPath = `${userId}/${vaultId}/${relPath}`;
    const { data, error } = await supabase.storage
      .from('vault-media')
      .createSignedUrl(objectPath, expiresInSec);
    return {
      signedUrl: data?.signedUrl ?? null,
      objectPath,
      error: error?.message,
    };
  }
}

export const fontEngine = new FontEngine();
