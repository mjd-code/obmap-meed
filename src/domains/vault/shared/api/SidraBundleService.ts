/**
 * SidraBundleService — 1:1 portable `.sidra/` bundle orchestration across:
 *   1. Native File System Access API (`FileSystemDirectoryHandle`)
 *   2. IndexedDB Virtual Vault Asset Store (`SidraAssetsDB`)
 *   3. ZIP Archive Export / Import (`JSZip`)
 * (ADR-0019, `docs/2-specs/sidra-config.md` AC-7)
 */

import type JSZip from 'jszip';
import {
  SIDRA_DIR,
  SIDRA_CONFIG_REL_PATH,
  SIDRA_WORKSPACE_STATE_REL_PATH,
  SIDRA_MINDMAP_LAYOUT_REL_PATH,
  SIDRA_BUNDLE_SUBDIRS,
} from '@/global/config/sidraPaths';
import { registerDomainPort } from '@/global/utils/domainPorts';
import {
  sanitizeBundleRelPath,
  sidraAssetsDB,
  type SidraAssetRecord,
} from '@/domains/vault/shared/api/SidraAssetsDB';

export {
  SIDRA_DIR,
  SIDRA_CONFIG_REL_PATH,
  SIDRA_WORKSPACE_STATE_REL_PATH,
  SIDRA_MINDMAP_LAYOUT_REL_PATH,
  SIDRA_BUNDLE_SUBDIRS,
};

const BINARY_EXTS = new Set(['.woff2', '.woff', '.ttf', '.otf', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.gif']);

const MIME_BY_EXT: Record<string, string> = {
  '.json': 'application/json',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.gif': 'image/gif',
};

export function isBinaryBundlePath(relPath: string): boolean {
  const dot = relPath.lastIndexOf('.');
  if (dot < 0) return false;
  return BINARY_EXTS.has(relPath.slice(dot).toLowerCase());
}

export function inferBundleMimeType(relPath: string): string {
  const dot = relPath.lastIndexOf('.');
  if (dot < 0) return 'application/octet-stream';
  return MIME_BY_EXT[relPath.slice(dot).toLowerCase()] ?? 'application/octet-stream';
}

type DirectoryIteratorHandle = FileSystemDirectoryHandle & {
  values?: () => AsyncIterable<FileSystemHandle>;
  entries?: () => AsyncIterable<[string, FileSystemHandle]>;
};

async function listDirectoryChildren(dirHandle: FileSystemDirectoryHandle): Promise<FileSystemHandle[]> {
  const iterHandle = dirHandle as DirectoryIteratorHandle;
  const children: FileSystemHandle[] = [];
  if (typeof iterHandle.values === 'function') {
    for await (const entry of iterHandle.values()) {
      children.push(entry);
    }
    return children;
  }
  if (typeof iterHandle.entries === 'function') {
    for await (const [, entry] of iterHandle.entries()) {
      children.push(entry);
    }
  }
  return children;
}

async function readFileHandleBytes(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }
  const buffer = await new Response(file).arrayBuffer();
  return new Uint8Array(buffer);
}

async function readFileHandleText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return await file.text();
  }
  return new TextDecoder().decode(await readFileHandleBytes(file));
}

export interface BundleZipImportReport {
  restoredPaths: string[];
  hasConfig: boolean;
  hasWorkspaceState: boolean;
  hasMindmapLayout: boolean;
}

export class SidraBundleService {
  /** Writes a text or binary payload into `<rootHandle>/.sidra/<relPath>`. */
  async writeFileToDirectoryHandle(
    rootHandle: FileSystemDirectoryHandle | null | undefined,
    relPath: string,
    data: string | Uint8Array,
  ): Promise<boolean> {
    if (!rootHandle) return false;
    try {
      const cleanPath = sanitizeBundleRelPath(relPath);
      const parts = cleanPath.split('/');
      const fileName = parts.pop()!;

      let currentDir = await rootHandle.getDirectoryHandle(SIDRA_DIR, { create: true });
      for (const segment of parts) {
        currentDir = await currentDir.getDirectoryHandle(segment, { create: true });
      }

      const fileHandle = await currentDir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      const writePayload: FileSystemWriteChunkType =
        typeof data === 'string'
          ? data
          : (data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);
      await writable.write(writePayload);
      await writable.close();
      return true;
    } catch (error) {
      console.error(`[SidraBundleService] Failed to write .sidra/${relPath}:`, error);
      return false;
    }
  }

  /** Reads `<rootHandle>/.sidra/<relPath>` as text or binary without throwing when absent. */
  async readFileFromDirectoryHandle(
    rootHandle: FileSystemDirectoryHandle | null | undefined,
    relPath: string,
    asBinary = isBinaryBundlePath(relPath),
  ): Promise<string | Uint8Array | null> {
    if (!rootHandle) return null;
    try {
      const cleanPath = sanitizeBundleRelPath(relPath);
      const parts = cleanPath.split('/');
      const fileName = parts.pop()!;

      let currentDir = await rootHandle.getDirectoryHandle(SIDRA_DIR, { create: false });
      for (const segment of parts) {
        currentDir = await currentDir.getDirectoryHandle(segment, { create: false });
      }

      const fileHandle = await currentDir.getFileHandle(fileName, { create: false });
      const file = await fileHandle.getFile();
      return asBinary ? await readFileHandleBytes(file) : await readFileHandleText(file);
    } catch {
      return null;
    }
  }

  /** Saves text into SidraAssetsDB and mirrors it to mounted FS handle if present. */
  async saveTextAsset(
    vaultId: string,
    relPath: string,
    text: string,
    rootHandle?: FileSystemDirectoryHandle | null,
    mimeType = inferBundleMimeType(relPath),
  ): Promise<SidraAssetRecord> {
    const rec = await sidraAssetsDB.writeText(vaultId, relPath, text, mimeType);
    if (rootHandle) {
      await this.writeFileToDirectoryHandle(rootHandle, rec.path, text);
    }
    return rec;
  }

  /** Saves binary asset (e.g. font `.woff2`/`.ttf`/`.otf`) into SidraAssetsDB + optional FS handle. */
  async saveBinaryAsset(
    vaultId: string,
    relPath: string,
    bytes: Uint8Array,
    mimeType = inferBundleMimeType(relPath),
    rootHandle?: FileSystemDirectoryHandle | null,
  ): Promise<{ record: SidraAssetRecord; sha256: string }> {
    const record = await sidraAssetsDB.writeBinary(vaultId, relPath, bytes, mimeType);
    if (rootHandle) {
      await this.writeFileToDirectoryHandle(rootHandle, record.path, bytes);
    }
    return { record, sha256: record.sha256 ?? '' };
  }

  /** Loads text asset preferring mounted FS handle (caching into SidraAssetsDB), falling back to SidraAssetsDB. */
  async loadTextAsset(
    vaultId: string,
    relPath: string,
    rootHandle?: FileSystemDirectoryHandle | null,
  ): Promise<string | null> {
    const cleanPath = sanitizeBundleRelPath(relPath);
    if (rootHandle) {
      const fromFs = await this.readFileFromDirectoryHandle(rootHandle, cleanPath, false);
      if (typeof fromFs === 'string') {
        await sidraAssetsDB.writeText(vaultId, cleanPath, fromFs, inferBundleMimeType(cleanPath));
        return fromFs;
      }
    }
    return sidraAssetsDB.readText(vaultId, cleanPath);
  }

  /** Loads binary asset preferring mounted FS handle (caching into SidraAssetsDB), falling back to SidraAssetsDB. */
  async loadBinaryAsset(
    vaultId: string,
    relPath: string,
    rootHandle?: FileSystemDirectoryHandle | null,
  ): Promise<Uint8Array | null> {
    const cleanPath = sanitizeBundleRelPath(relPath);
    if (rootHandle) {
      const fromFs = await this.readFileFromDirectoryHandle(rootHandle, cleanPath, true);
      if (fromFs instanceof Uint8Array) {
        await sidraAssetsDB.writeBinary(vaultId, cleanPath, fromFs, inferBundleMimeType(cleanPath));
        return fromFs;
      }
    }
    return sidraAssetsDB.readBinary(vaultId, cleanPath);
  }

  async listVaultBundle(vaultId: string, prefix?: string): Promise<SidraAssetRecord[]> {
    return sidraAssetsDB.listEntries(vaultId, prefix);
  }

  async deleteBundleAsset(
    vaultId: string,
    relPath: string,
  ): Promise<void> {
    await sidraAssetsDB.deleteEntry(vaultId, relPath);
  }

  async deleteVaultBundle(vaultId: string): Promise<void> {
    await sidraAssetsDB.deleteVault(vaultId);
  }

  /** Synchronizes every `.sidra/` entry in SidraAssetsDB out to a mounted FileSystemDirectoryHandle. */
  async syncBundleToDirectoryHandle(
    vaultId: string,
    rootHandle: FileSystemDirectoryHandle | null | undefined,
  ): Promise<string[]> {
    if (!rootHandle) return [];
    const entries = await sidraAssetsDB.listEntries(vaultId);
    const written: string[] = [];

    for (const entry of entries) {
      const payload = entry.kind === 'binary' ? entry.bytes : entry.text;
      if (payload === undefined) continue;
      const ok = await this.writeFileToDirectoryHandle(rootHandle, entry.path, payload);
      if (ok) written.push(entry.path);
    }
    return written;
  }

  /** Hydrates all `.sidra/` entries from a mounted FileSystemDirectoryHandle into SidraAssetsDB. */
  async hydrateBundleFromDirectoryHandle(
    vaultId: string,
    rootHandle: FileSystemDirectoryHandle | null | undefined,
  ): Promise<string[]> {
    if (!rootHandle) return [];
    let sidraDir: FileSystemDirectoryHandle;
    try {
      sidraDir = await rootHandle.getDirectoryHandle(SIDRA_DIR, { create: false });
    } catch {
      return [];
    }

    const hydrated: string[] = [];

    const walk = async (dir: FileSystemDirectoryHandle, prefixParts: string[]): Promise<void> => {
      const children = await listDirectoryChildren(dir);
      for (const child of children) {
        const nextParts = [...prefixParts, child.name];
        if (child.kind === 'directory') {
          await walk(child as FileSystemDirectoryHandle, nextParts);
          continue;
        }
        if (child.kind === 'file') {
          const relPath = sanitizeBundleRelPath(nextParts.join('/'));
          const file = await (child as FileSystemFileHandle).getFile();
          if (isBinaryBundlePath(relPath)) {
            const bytes = await readFileHandleBytes(file);
            await sidraAssetsDB.writeBinary(vaultId, relPath, bytes, inferBundleMimeType(relPath));
          } else {
            const text = await readFileHandleText(file);
            await sidraAssetsDB.writeText(vaultId, relPath, text, inferBundleMimeType(relPath));
          }
          hydrated.push(relPath);
        }
      }
    };

    await walk(sidraDir, []);
    return hydrated.sort();
  }

  /** Adds all `.sidra/` assets for `vaultId` into a JSZip archive under `.sidra/...`. */
  async writeBundleToZip(
    vaultId: string,
    zip: JSZip,
    options?: { includeWorkspaceState?: boolean },
  ): Promise<string[]> {
    const entries = await sidraAssetsDB.listEntries(vaultId);
    const includeWorkspaceState = options?.includeWorkspaceState ?? true;
    const exportedPaths: string[] = [];

    for (const entry of entries) {
      if (!includeWorkspaceState && entry.path === SIDRA_WORKSPACE_STATE_REL_PATH) {
        continue;
      }
      const zipPath = `${SIDRA_DIR}/${entry.path}`;
      if (entry.kind === 'binary' && entry.bytes) {
        zip.file(zipPath, entry.bytes);
        exportedPaths.push(entry.path);
      } else if (entry.text !== undefined) {
        zip.file(zipPath, entry.text);
        exportedPaths.push(entry.path);
      }
    }

    return exportedPaths;
  }

  /** Restores `.sidra/**` files from a JSZip archive into SidraAssetsDB (and optional FS handle). */
  async importBundleFromZip(
    vaultId: string,
    zip: JSZip,
    rootHandle?: FileSystemDirectoryHandle | null,
  ): Promise<BundleZipImportReport> {
    const tasks: Array<Promise<string | null>> = [];

    zip.forEach((rawZipPath, zipEntry) => {
      if (zipEntry.dir) return;
      const normalized = rawZipPath.replace(/\\/g, '/').replace(/^\.\/+/, '');
      if (!normalized.startsWith(`${SIDRA_DIR}/`)) return;

      const relRaw = normalized.slice(`${SIDRA_DIR}/`.length);
      if (!relRaw) return;

      tasks.push(
        (async () => {
          const cleanPath = sanitizeBundleRelPath(relRaw);
          if (isBinaryBundlePath(cleanPath)) {
            const bytes = await zipEntry.async('uint8array');
            await sidraAssetsDB.writeBinary(vaultId, cleanPath, bytes, inferBundleMimeType(cleanPath));
            if (rootHandle) {
              await this.writeFileToDirectoryHandle(rootHandle, cleanPath, bytes);
            }
          } else {
            const text = await zipEntry.async('string');
            await sidraAssetsDB.writeText(vaultId, cleanPath, text, inferBundleMimeType(cleanPath));
            if (rootHandle) {
              await this.writeFileToDirectoryHandle(rootHandle, cleanPath, text);
            }
          }
          return cleanPath;
        })(),
      );
    });

    const restoredPaths = (await Promise.all(tasks)).filter((p): p is string => p !== null).sort();
    return {
      restoredPaths,
      hasConfig: restoredPaths.includes(SIDRA_CONFIG_REL_PATH),
      hasWorkspaceState: restoredPaths.includes(SIDRA_WORKSPACE_STATE_REL_PATH),
      hasMindmapLayout: restoredPaths.includes(SIDRA_MINDMAP_LAYOUT_REL_PATH),
    };
  }
}

export const sidraBundleService = new SidraBundleService();

registerDomainPort('bundle', {
  saveTextAsset: (vaultId, relPath, text, rootHandle) =>
    sidraBundleService.saveTextAsset(vaultId, relPath, text, rootHandle),
  loadTextAsset: (vaultId, relPath, rootHandle) =>
    sidraBundleService.loadTextAsset(vaultId, relPath, rootHandle),
  listVaultBundle: (vaultId, prefix) =>
    sidraBundleService.listVaultBundle(vaultId, prefix),
  deleteBundleAsset: (vaultId, relPath) =>
    sidraBundleService.deleteBundleAsset(vaultId, relPath),
  writeFileToDirectoryHandle: (rootHandle, relPath, data) =>
    sidraBundleService.writeFileToDirectoryHandle(rootHandle, relPath, data),
  readFileFromDirectoryHandle: (rootHandle, relPath, asBinary) =>
    sidraBundleService.readFileFromDirectoryHandle(rootHandle, relPath, asBinary),
});
