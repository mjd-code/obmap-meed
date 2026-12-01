/**
 * Sidecar Spatial Manifest persistence (`XMIND-STEP-06`, `ADR-0013`).
 *
 * Stores purely spatial graph metadata (`boundaries`, `summaries`, `relationships`,
 * `manualNodeOffsets`) in `.sidra/mindmap-layout.json` and canonical
 * `sidra-mindmap-layout:<vaultId>` browser storage, keeping `.md` Markdown bodies
 * 100% pure (`AGENTS.md` Rule 6).
 */

import type {
  BoundaryGroup,
  ManualNodeOffset,
  MindmapStructureClass,
  RelationshipEdge,
  SummaryGroup,
  TopicShape,
} from '@/global/types/graph.types';
import {
  readMigratedLocalStorageItem,
  writeCanonicalLocalStorageItem,
} from '@/global/utils/storageKeyMigrator';
import { SIDRA_MINDMAP_LAYOUT_REL_PATH } from '@/global/config/sidraPaths';
import { resolveDomainPort } from '@/global/utils/domainPorts';

export const MINDMAP_MANIFEST_CANONICAL_DIR = '.sidra';
export const MINDMAP_MANIFEST_LEGACY_DIR = '.sidra';
export const MINDMAP_MANIFEST_FILENAME = 'mindmap-layout.json';
export const MINDMAP_MANIFEST_CANONICAL_PATH = `${MINDMAP_MANIFEST_CANONICAL_DIR}/${MINDMAP_MANIFEST_FILENAME}`;
export const MINDMAP_MANIFEST_LEGACY_PATH = `${MINDMAP_MANIFEST_LEGACY_DIR}/${MINDMAP_MANIFEST_FILENAME}`;

const LS_MANIFEST_PREFIX_CANONICAL = 'sidra-mindmap-layout:';

export interface OutlineNodeStyleRecord {
  structureClass?: MindmapStructureClass;
  topicShape?: TopicShape;
}

export interface MindmapLayoutManifest {
  version: 1;
  updatedAt: string;
  boundaries: BoundaryGroup[];
  summaries: SummaryGroup[];
  relationships: RelationshipEdge[];
  manualNodeOffsets: Record<string, ManualNodeOffset>;
  outlineOverrides?: Record<string, OutlineNodeStyleRecord>;
}

export function createEmptyMindmapLayoutManifest(): MindmapLayoutManifest {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    boundaries: [],
    summaries: [],
    relationships: [],
    manualNodeOffsets: {},
  };
}

export function serializeMindmapLayoutManifest(
  input: Omit<MindmapLayoutManifest, 'version' | 'updatedAt'> & { updatedAt?: string },
): string {
  const payload: MindmapLayoutManifest = {
    version: 1,
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    boundaries: Array.isArray(input.boundaries) ? input.boundaries : [],
    summaries: Array.isArray(input.summaries) ? input.summaries : [],
    relationships: Array.isArray(input.relationships) ? input.relationships : [],
    manualNodeOffsets: input.manualNodeOffsets ?? {},
    ...(input.outlineOverrides ? { outlineOverrides: input.outlineOverrides } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseMindmapLayoutManifest(raw: string): MindmapLayoutManifest | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<MindmapLayoutManifest> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      boundaries: Array.isArray(parsed.boundaries) ? parsed.boundaries : [],
      summaries: Array.isArray(parsed.summaries) ? parsed.summaries : [],
      relationships: Array.isArray(parsed.relationships) ? parsed.relationships : [],
      manualNodeOffsets:
        parsed.manualNodeOffsets && typeof parsed.manualNodeOffsets === 'object'
          ? parsed.manualNodeOffsets
          : {},
      ...(parsed.outlineOverrides && typeof parsed.outlineOverrides === 'object'
        ? { outlineOverrides: parsed.outlineOverrides }
        : {}),
    };
  } catch {
    return null;
  }
}

export function saveVaultMindmapManifest(
  vaultId: string,
  manifest: Omit<MindmapLayoutManifest, 'version' | 'updatedAt'>,
): void {
  if (!vaultId) return;
  const serialized = serializeMindmapLayoutManifest(manifest);
  writeCanonicalLocalStorageItem(
    `${LS_MANIFEST_PREFIX_CANONICAL}${vaultId}`,
    serialized,
  );
  void resolveDomainPort('bundle').then((bundle) =>
    bundle?.saveTextAsset(vaultId, SIDRA_MINDMAP_LAYOUT_REL_PATH, serialized),
  );
}

export function loadVaultMindmapManifest(vaultId: string): MindmapLayoutManifest | null {
  if (!vaultId) return null;
  const raw = readMigratedLocalStorageItem(`${LS_MANIFEST_PREFIX_CANONICAL}${vaultId}`);
  return raw ? parseMindmapLayoutManifest(raw) : null;
}

/** Writes `.sidra/mindmap-layout.json` into a mounted File System Access API vault folder. */
export async function writeMindmapManifestToDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle | null | undefined,
  manifest: Omit<MindmapLayoutManifest, 'version' | 'updatedAt'>,
  vaultId?: string,
): Promise<boolean> {
  if (!rootHandle) return false;
  const serialized = serializeMindmapLayoutManifest(manifest);
  const bundle = await resolveDomainPort('bundle');
  if (!bundle) return false;
  if (vaultId) {
    await bundle.saveTextAsset(
      vaultId,
      SIDRA_MINDMAP_LAYOUT_REL_PATH,
      serialized,
      rootHandle,
    );
    return true;
  }
  return bundle.writeFileToDirectoryHandle(
    rootHandle,
    SIDRA_MINDMAP_LAYOUT_REL_PATH,
    serialized,
  );
}

/** Reads `.sidra/mindmap-layout.json` from a mounted folder handle. */
export async function readMindmapManifestFromDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle | null | undefined,
): Promise<MindmapLayoutManifest | null> {
  if (!rootHandle) return null;
  const bundle = await resolveDomainPort('bundle');
  if (!bundle) return null;
  const raw = await bundle.readFileFromDirectoryHandle(
    rootHandle,
    SIDRA_MINDMAP_LAYOUT_REL_PATH,
    false,
  );
  return typeof raw === 'string' ? parseMindmapLayoutManifest(raw) : null;
}
