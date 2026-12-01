import { describe, it, expect, beforeEach } from 'vitest';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { useEditorSettingsStore } from '@/domains/editor/shared/stores/useEditorSettingsStore';
import { validateAppConfigJson } from '@/domains/settings/shared/utils/configSchemaValidator';
import { buildDefaultSidraConfigV3 } from '@/domains/settings/shared/utils/sidraConfigV3.schema';
import { buildDefaultVaultManifestV4 } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import {
  sanitizeBundleRelPath,
  sidraAssetsDB,
} from '@/domains/vault/shared/api/SidraAssetsDB';
import { sidraBundleService } from '@/domains/vault/shared/api/SidraBundleService';
import { ImportExportService, type GraphNode } from '@/domains/vault/shared/api/ImportExportService';
import { workspaceStateService } from '@/domains/workspace/shared/api/WorkspaceStateService';
import { allGroups, useWorkspaceStore } from '@/domains/workspace/shared/stores/useWorkspaceStore';
import { useUIStore } from '@/domains/workspace/shared/stores/useUIStore';

interface MockMemDir {
  kind: 'directory';
  name: string;
  dirs: Map<string, MockMemDir>;
  files: Map<string, Uint8Array>;
}

function createMockDirectoryHandle(name = 'vault-root'): {
  handle: FileSystemDirectoryHandle;
  tree: MockMemDir;
} {
  const tree: MockMemDir = { kind: 'directory', name, dirs: new Map(), files: new Map() };

  const toUint8 = async (chunk: FileSystemWriteChunkType): Promise<Uint8Array> => {
    if (typeof chunk === 'string') return new TextEncoder().encode(chunk);
    if (chunk instanceof Uint8Array) return new Uint8Array(chunk);
    if (chunk instanceof ArrayBuffer) return new Uint8Array(chunk);
    if (ArrayBuffer.isView(chunk)) {
      return new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    }
    if (chunk instanceof Blob) {
      return new Uint8Array(await chunk.arrayBuffer());
    }
    throw new Error('Unsupported mock write chunk');
  };

  const makeFileHandle = (dir: MockMemDir, fileName: string): FileSystemFileHandle =>
    ({
      kind: 'file',
      name: fileName,
      async getFile() {
        const bytes = dir.files.get(fileName);
        if (!bytes) throw new Error(`File not found: ${fileName}`);
        const copy = new Uint8Array(bytes);
        return {
          name: fileName,
          size: copy.byteLength,
          async text() {
            return new TextDecoder().decode(copy);
          },
          async arrayBuffer() {
            return copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.byteLength);
          },
        } as unknown as File;
      },
      async createWritable() {
        const chunks: Uint8Array[] = [];
        return {
          async write(data: FileSystemWriteChunkType) {
            chunks.push(await toUint8(data));
          },
          async close() {
            const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
            const merged = new Uint8Array(total);
            let offset = 0;
            for (const c of chunks) {
              merged.set(c, offset);
              offset += c.byteLength;
            }
            dir.files.set(fileName, merged);
          },
        } as unknown as FileSystemWritableFileStream;
      },
    }) as unknown as FileSystemFileHandle;

  const makeDirHandle = (dir: MockMemDir): FileSystemDirectoryHandle =>
    ({
      kind: 'directory',
      name: dir.name,
      async getDirectoryHandle(subName: string, opts?: { create?: boolean }) {
        let sub = dir.dirs.get(subName);
        if (!sub) {
          if (!opts?.create) throw new Error(`Directory not found: ${subName}`);
          sub = { kind: 'directory', name: subName, dirs: new Map(), files: new Map() };
          dir.dirs.set(subName, sub);
        }
        return makeDirHandle(sub);
      },
      async getFileHandle(fileName: string, opts?: { create?: boolean }) {
        if (!dir.files.has(fileName)) {
          if (!opts?.create) throw new Error(`File not found: ${fileName}`);
          dir.files.set(fileName, new Uint8Array(0));
        }
        return makeFileHandle(dir, fileName);
      },
      async *values() {
        for (const sub of dir.dirs.values()) {
          yield makeDirHandle(sub);
        }
        for (const fileName of dir.files.keys()) {
          yield makeFileHandle(dir, fileName);
        }
      },
    }) as unknown as FileSystemDirectoryHandle;

  return { handle: makeDirHandle(tree), tree };
}

describe('Wave A + Wave 1B (ADR-0026): 4-Scope Config Separation, Vault Manifest v4 & .sidra/ Bundle', () => {
  beforeEach(async () => {
    localStorage.clear();
    await sidraAssetsDB.clearAll();
    unifiedConfigEngine.resetForTesting();
    workspaceStateService.resetForTesting();
    useSidraConfigStore.getState().resetStore();
    useWorkspaceStore.getState().resetLayout();
    useUIStore.getState().reset();
    await unifiedConfigEngine.flush();
    await workspaceStateService.flush();
  });

  it('AC-1 & sidra-config AC-4: validates 7-block Vault Manifest v4 and rejects Scope A/C keys with exact line errors', () => {
    const manifest = buildDefaultVaultManifestV4({ vaultId: 'v-zod', name: 'Enterprise Vault' });
    manifest.recommended_extensions = ['org.example.cite'];
    manifest.canvas_defaults.solver = 'argument-map';
    manifest.schema.required_yaml = ['claim_type', 'epistemic_status'];

    const okRes = validateAppConfigJson(JSON.stringify(manifest, null, 2));
    expect(okRes.valid).toBe(true);
    expect(okRes.statusLabel).toBe('Valid (.sidra/config.json Schema v4)');
    expect(okRes.parsed?.meta.schema_version).toBe(4);

    // Injecting Scope A `appearance` or Scope C `plugin_configs` must be flagged with line numbers
    const leaked = {
      ...(structuredClone(manifest) as unknown as Record<string, unknown>),
      appearance: { theme: 'daylight-paper' },
      plugin_configs: { 'org.example.cite': { style: 'IEEE' } },
    };
    const leakedRes = validateAppConfigJson(JSON.stringify(leaked, null, 2));
    expect(leakedRes.valid).toBe(false);
    expect(leakedRes.errors.some((e) => e.property === 'appearance' && typeof e.line === 'number')).toBe(true);
    expect(leakedRes.errors.some((e) => e.property === 'plugin_configs' && typeof e.line === 'number')).toBe(true);

    const badEnum = structuredClone(manifest) as unknown as Record<string, Record<string, unknown>>;
    badEnum.mode.primary_mode = 'unsupported';
    const enumRes = validateAppConfigJson(JSON.stringify(badEnum, null, 2));
    expect(enumRes.valid).toBe(false);
    expect(enumRes.errors.some((e) => e.property === 'mode.primary_mode')).toBe(true);
  });

  it('sidra-config AC-1: separates Scope A (UserPreferencesStore) from Scope B (.sidra/config.json) without dirtying disk manifest', async () => {
    localStorage.setItem('app-theme', '{"legacy":true}');
    localStorage.setItem('editor-settings', '{"legacy":true}');
    localStorage.setItem('workspace-layout', '{"legacy":true}');
    localStorage.setItem('ui-storage', '{"legacy":true}');
    localStorage.setItem('sidra-vault-config-v2:v-1', '{"legacy":true}');

    unifiedConfigEngine.hydrateBootSync();
    expect(localStorage.getItem('app-theme')).toBeNull();
    expect(localStorage.getItem('editor-settings')).toBeNull();
    expect(localStorage.getItem('workspace-layout')).toBeNull();
    expect(localStorage.getItem('ui-storage')).toBeNull();
    expect(localStorage.getItem('sidra-vault-config-v2:v-1')).toBeNull();

    const { handle, tree } = createMockDirectoryHandle('my-vault');
    await unifiedConfigEngine.hydrateVault('v-sync', 'Unified Vault', handle);
    const manifestBefore = await sidraBundleService.readFileFromDirectoryHandle(handle, 'config.json', false);

    useThemeStore.getState().setPreset('nord-scholar');
    useThemeStore.getState().updateTypography({ uiFont: 'OpenDyslexic', uiScale: 1.15 });
    useThemeStore.getState().setCustomCssSnippet('.note-heading { letter-spacing: 0.03em; }');
    useEditorSettingsStore.getState().updateAppearance({ showLineNumbers: true, fontSize: 18 });
    useEditorSettingsStore.getState().updateBehavior({ indentUnit: 4 });
    await unifiedConfigEngine.flush();

    // Scope A mutations MUST NOT modify `.sidra/config.json` on disk or in rawDraft!
    expect(useSidraConfigStore.getState().isRawDirty).toBe(false);
    const manifestAfter = await sidraBundleService.readFileFromDirectoryHandle(handle, 'config.json', false);
    expect(manifestAfter).toBe(manifestBefore);
    expect(manifestAfter as string).not.toContain('nord-scholar');

    const prefs = useUserPreferencesStore.getState().preferences;
    expect(prefs.appearance.theme).toBe('nord-scholar');
    expect(prefs.appearance.fonts.slots.ui).toBe('OpenDyslexic');
    expect(prefs.appearance.fonts.ui_scale).toBe(1.15);
    expect(prefs.appearance.snippets.inline_css).toContain('.sidra-themed-root .note-heading');
    expect(prefs.appearance.editor.show_line_numbers).toBe(true);
    expect(prefs.appearance.editor.font_size_px).toBe(18);
    expect(prefs.appearance.editor.indent_unit).toBe(4);

    expect(tree.files.has('.vault-config.json')).toBe(false);
    const sidraDir = tree.dirs.get('.sidra');
    expect(sidraDir?.files.has('config.json')).toBe(true);

    // Scope B raw JSON edit flows cleanly into manifest + canvas/schema projection without altering Scope A theme
    const edited = structuredClone(useSidraConfigStore.getState().manifest);
    edited.schema.default_template = 'argument-claim';
    edited.canvas_defaults.solver = 'fishbone';
    useSidraConfigStore.getState().setRawDraft(JSON.stringify(edited, null, 2));
    const applyRes = useSidraConfigStore.getState().applyRawDraft();
    expect(applyRes.valid).toBe(true);
    expect(useThemeStore.getState().appearance.presetId).toBe('nord-scholar');
    expect(useEditorSettingsStore.getState().appearance.fontSize).toBe(18);
    expect(useSidraConfigStore.getState().manifest.canvas_defaults.solver).toBe('fishbone');
    await unifiedConfigEngine.flush();
  });

  it('sidra-config AC-2: performs lossless v3 -> v4 migration, moves plugin_kv to SidraAssetsDB, and seeds UserPreferencesStore only when uncustomized', async () => {
    // Case A: First-import seed when user has NOT customized Scope A yet
    const legacyV3 = buildDefaultSidraConfigV3({ vaultId: 'v-legacy-a', name: 'Legacy V3 Vault A' });
    legacyV3.appearance.theme = 'warm-sepia';
    legacyV3.appearance.fonts.slots.prose = 'Newsreader';
    legacyV3.extensions.hotkeys = { 'editor:bold': 'Mod-B' };
    legacyV3.extensions.plugin_configs = { 'org.example.cite': { style: 'IEEE' } };

    const fsA = createMockDirectoryHandle('legacy-vault-a');
    await sidraBundleService.writeFileToDirectoryHandle(fsA.handle, 'config.json', JSON.stringify(legacyV3, null, 2));

    const migratedManifestA = await unifiedConfigEngine.hydrateVault('v-legacy-a', 'Legacy V3 Vault A', fsA.handle);
    await unifiedConfigEngine.flush();

    expect(migratedManifestA.meta.schema_version).toBe(4);
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe('warm-sepia');
    expect(useUserPreferencesStore.getState().preferences.appearance.fonts.slots.prose).toBe('Newsreader');
    expect(useUserPreferencesStore.getState().preferences.hotkeys['editor:bold']).toBe('Mod-B');
    expect(sidraAssetsDB.getPluginKvSync('v-legacy-a', 'org.example.cite')).toEqual({ style: 'IEEE' });

    const rewrittenDiskA = await sidraBundleService.readFileFromDirectoryHandle(fsA.handle, 'config.json', false);
    const parsedDiskA = JSON.parse(rewrittenDiskA as string) as Record<string, unknown>;
    expect((parsedDiskA.meta as { schema_version: number }).schema_version).toBe(4);
    expect(parsedDiskA.appearance).toBeUndefined();
    expect(parsedDiskA.extensions).toBeUndefined();

    // Case B: User HAS customized Scope A -> importing another legacy v3 vault MUST NOT overwrite user prefs
    useThemeStore.getState().setPreset('obsidian-oled');
    useUserPreferencesStore.getState().setLocale('id');

    const legacyV3B = buildDefaultSidraConfigV3({ vaultId: 'v-legacy-b', name: 'Legacy V3 Vault B' });
    legacyV3B.appearance.theme = 'daylight-paper';
    legacyV3B.extensions.hotkeys = { 'evil:override': 'Mod-X' };
    legacyV3B.extensions.plugin_configs = { 'org.example.math': { engine: 'katex' } };

    const fsB = createMockDirectoryHandle('legacy-vault-b');
    await sidraBundleService.writeFileToDirectoryHandle(fsB.handle, 'config.json', JSON.stringify(legacyV3B, null, 2));

    const migratedManifestB = await unifiedConfigEngine.hydrateVault('v-legacy-b', 'Legacy V3 Vault B', fsB.handle);
    await unifiedConfigEngine.flush();

    expect(migratedManifestB.meta.schema_version).toBe(4);
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe('obsidian-oled');
    expect(useUserPreferencesStore.getState().preferences.locale).toBe('id');
    expect(useUserPreferencesStore.getState().preferences.hotkeys['evil:override']).toBeUndefined();
    expect(sidraAssetsDB.getPluginKvSync('v-legacy-b', 'org.example.math')).toEqual({ engine: 'katex' });
  });

  it('sidra-config AC-4: enforces org_policy locks across Scope A (appearance.theme) & Scope B (schema) for non-admins', async () => {
    await unifiedConfigEngine.hydrateVault('v-lock', 'Locked Org Vault');
    unifiedConfigEngine.setOrgPolicyLock('appearance.theme', 'high-contrast-aaa', true);
    unifiedConfigEngine.setSessionOverride('appearance.theme', 'warm-sepia');

    const nonAdmin = unifiedConfigEngine.resolvePath<string>('appearance.theme', {
      isActorAdmin: false,
    });
    expect(nonAdmin).toEqual({
      value: 'high-contrast-aaa',
      sourceLayer: 'org_policy',
      isLockedByAdmin: true,
    });

    const admin = unifiedConfigEngine.resolvePath<string>('appearance.theme', {
      isActorAdmin: true,
    });
    expect(admin).toEqual({
      value: 'warm-sepia',
      sourceLayer: 'session',
      isLockedByAdmin: true,
    });

    // Attempting to change Scope A theme as non-admin cannot bypass org_policy lock
    useThemeStore.getState().setPreset('daylight-paper');
    expect(useThemeStore.getState().appearance.presetId).toBe('high-contrast-aaa');
  });

  it('sidra-config AC-5: achieves 1:1 .sidra/ portable bundle parity across FS Handle -> SidraAssetsDB -> ZIP -> Fresh Vault + FS Handle', async () => {
    expect(() => sanitizeBundleRelPath('../etc/passwd')).toThrow();
    expect(() => sanitizeBundleRelPath('/absolute/path.json')).toThrow();

    const sourceFs = createMockDirectoryHandle('source-vault');
    const sourceManifest = buildDefaultVaultManifestV4({ vaultId: 'src-vault', name: 'Source Portable Vault' });
    sourceManifest.canvas_defaults.solver = 'argument-map';
    const fontBinary = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0xaa, 0xfe]);
    const themeJson = JSON.stringify({ id: 'ocean', label: 'Ocean', mode: 'dark' }, null, 2);
    const snippetCss = '.note-title { font-weight: 700; }';
    const pluginManifest = JSON.stringify({ id: 'demo.plugin', name: 'Demo', version: '1.0.0' }, null, 2);
    const mindmapJson = JSON.stringify({ version: 1, updatedAt: '2026-11-21T00:00:00Z', boundaries: [], summaries: [], relationships: [], manualNodeOffsets: {} }, null, 2);
    const wsStateJson = JSON.stringify({
      version: 1,
      updated_at: '2026-11-21T00:00:00Z',
      layout: { root: null, activeGroupId: null },
      ui: {
        activeTool: 'files',
        rightSidebarOpen: true,
        leftSidebarPinned: true,
        rightSidebarPinned: false,
        expandedFolderIds: ['folder-1'],
        editorViewMode: 'split',
        editorLayoutMode: 'wide',
      },
    }, null, 2);

    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'config.json', JSON.stringify(sourceManifest, null, 2));
    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'workspace-state.json', wsStateJson);
    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'mindmap-layout.json', mindmapJson);
    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'fonts/CustomFont.woff2', fontBinary);
    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'themes/ocean/theme.json', themeJson);
    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'snippets/focus.css', snippetCss);
    await sidraBundleService.writeFileToDirectoryHandle(sourceFs.handle, 'plugins/demo/manifest.json', pluginManifest);

    // 1. Hydrate from Source FS Handle into SidraAssetsDB
    const hydrated = await sidraBundleService.hydrateBundleFromDirectoryHandle('src-vault', sourceFs.handle);
    expect(hydrated).toEqual([
      'config.json',
      'fonts/CustomFont.woff2',
      'mindmap-layout.json',
      'plugins/demo/manifest.json',
      'snippets/focus.css',
      'themes/ocean/theme.json',
      'workspace-state.json',
    ]);

    // 2. Export entire vault + `.sidra/` bundle to ZIP
    const io = new ImportExportService();
    const notes: GraphNode[] = [
      { id: 'folder-1', name: 'Notes', content: '', type: 'folder', parentId: null, depth: 0, tags: [] },
      { id: 'note-1', name: 'Alpha', content: '# Alpha Note', type: 'file', parentId: 'folder-1', depth: 1, tags: ['core'] },
    ];
    const zipBlob = await io.exportData(notes, {
      type: 'vault',
      format: 'zip',
      vaultId: 'src-vault',
      includeSidraBundle: true,
    });

    // 3. Import ZIP into a completely fresh vault ID + Target FS Handle
    const targetFs = createMockDirectoryHandle('target-vault');
    const zipFile = new File([zipBlob], 'portable-vault.zip', { type: 'application/zip' });
    const importRes = await io.importZip(zipFile, [], new Map(), 'rename', {
      vaultId: 'dst-vault',
      directoryHandle: targetFs.handle,
    });

    expect(importRes.success).toBe(true);
    expect(importRes.nodes.map((n) => n.name).sort()).toEqual(['Alpha', 'Notes']);
    expect(importRes.sidraBundleRestored?.hasConfig).toBe(true);
    expect(importRes.sidraBundleRestored?.hasWorkspaceState).toBe(true);
    expect(importRes.sidraBundleRestored?.hasMindmapLayout).toBe(true);
    expect(importRes.sidraBundleRestored?.restoredPaths).toEqual(hydrated);

    // 4. Verify byte-for-byte parity in SidraAssetsDB and Target FS Handle
    const restoredFontDb = await sidraAssetsDB.readBinary('dst-vault', 'fonts/CustomFont.woff2');
    expect(restoredFontDb).toEqual(fontBinary);
    const restoredFontDisk = await sidraBundleService.readFileFromDirectoryHandle(
      targetFs.handle,
      'fonts/CustomFont.woff2',
      true,
    );
    expect(restoredFontDisk).toEqual(fontBinary);
    expect(await sidraAssetsDB.readText('dst-vault', 'themes/ocean/theme.json')).toBe(themeJson);
    expect(await sidraAssetsDB.readText('dst-vault', 'snippets/focus.css')).toBe(snippetCss);
    expect(await sidraAssetsDB.readText('dst-vault', 'plugins/demo/manifest.json')).toBe(pluginManifest);
    expect(await sidraBundleService.readFileFromDirectoryHandle(targetFs.handle, 'snippets/focus.css', false)).toBe(
      snippetCss,
    );
  });

  it('isolates volatile workspace tabs/pins in .sidra/workspace-state.json without dirtying .sidra/config.json', async () => {
    const { handle } = createMockDirectoryHandle('ws-vault');
    await unifiedConfigEngine.hydrateVault('v-ws', 'Workspace Isolation Vault', handle);
    await workspaceStateService.hydrateVault('v-ws', handle);

    const configBefore = await sidraBundleService.readFileFromDirectoryHandle(handle, 'config.json', false);

    useWorkspaceStore.getState().loadVaultLayout('v-ws');
    useWorkspaceStore.getState().openView({ type: 'markdown', nodeId: 'n-99', title: 'Research Note' });
    const activeGroup = useWorkspaceStore.getState().getActiveGroup();
    expect(activeGroup).not.toBeNull();
    useWorkspaceStore.getState().splitGroup(activeGroup!.id, 'horizontal');
    useUIStore.getState().setLeftSidebarPinned(true);
    useUIStore.getState().setActiveTool('vcs');
    useUIStore.getState().setEditorViewMode('split');

    await workspaceStateService.flush();
    await unifiedConfigEngine.flush();

    expect(useSidraConfigStore.getState().isRawDirty).toBe(false);
    const configAfter = await sidraBundleService.readFileFromDirectoryHandle(handle, 'config.json', false);
    expect(configAfter).toBe(configBefore);

    const wsRaw = await sidraBundleService.readFileFromDirectoryHandle(handle, 'workspace-state.json', false);
    expect(typeof wsRaw).toBe('string');
    expect(wsRaw as string).toContain('Research Note');

    workspaceStateService.resetForTesting();
    await sidraAssetsDB.clearAll();
    await workspaceStateService.hydrateVault('v-ws', handle);
    let restoredGroups = allGroups(useWorkspaceStore.getState().root);
    expect(restoredGroups).toHaveLength(2);
    expect(
      restoredGroups.some((g) => g.leaves.some((l) => l.view.title === 'Research Note')),
    ).toBe(true);
    expect(useUIStore.getState().leftSidebarPinned).toBe(true);
    expect(useUIStore.getState().activeTool).toBe('vcs');
    expect(useUIStore.getState().editorViewMode).toBe('split');

    workspaceStateService.resetForTesting();
    await workspaceStateService.hydrateVault('v-ws');
    restoredGroups = allGroups(useWorkspaceStore.getState().root);
    expect(restoredGroups).toHaveLength(2);
    expect(useUIStore.getState().leftSidebarPinned).toBe(true);
  });
});
