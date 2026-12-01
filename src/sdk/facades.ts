/**
 * 11 Domain API Facades (`app.<domain>`) + Permission Broker (`@sidra/sdk` v1, ADR-0022).
 */

import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { resolveEffectivePalette } from '@/domains/settings/shared/api/ThemeStudioService';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import { saveVaultCssSnippetFile } from '@/domains/settings/shared/utils/cssTokenizerSanitizer';
import type { ThemePresetId } from '@/domains/settings/shared/utils/themePresets';
import { metadataCache } from '@/domains/metadata/shared/api/MetadataCache';
import { sidraAssetsDB } from '@/domains/vault/shared/api/SidraAssetsDB';
import { sidraBundleService } from '@/domains/vault/shared/api/SidraBundleService';
import { getVaultManager } from '@/domains/vault/shared/api/VaultManagerSingleton';
import { getBacklinksForNode } from '@/domains/workspace/shared/api/workspaceActions';
import { chromeLayoutService } from '@/domains/workspace/shared/api/ChromeLayoutService';
import {
  paneChromeRegistry,
  ribbonRegistry,
  sidebarDockRegistry,
  statusBarRegistry,
  topBarRegistry,
  viewRegistry,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { useWorkspaceStore } from '@/domains/workspace/shared/stores/useWorkspaceStore';
import { useNodeStore, useUIStore, useVaultStore, type Node } from '@/global/stores';
import { toDisposable } from './lifecycle';
import type { ExtensionManifest, ExtensionPermission } from './manifest.schema';
import {
  commandRegistry,
  editorExtensionRegistry,
  extensionSettingsRegistry,
  graphExtensionRegistry,
  metadataExtensionRegistry,
  sdkEventBus,
} from './registries';
import type { Disposable, SidraAppFacade } from './types';

export class PermissionError extends Error {
  constructor(
    public readonly pluginId: string,
    public readonly permission: ExtensionPermission,
  ) {
    super(`[SDK:PermissionDenied] Extension "${pluginId}" lacks required permission "${permission}".`);
    this.name = 'PermissionError';
  }
}

export {
  commandRegistry,
  extensionSettingsRegistry,
  editorExtensionRegistry,
  graphExtensionRegistry,
  metadataExtensionRegistry,
  sdkEventBus,
  useExtensionSettingsVersion,
} from './registries';

function readPluginConfig(pluginId: string): Record<string, unknown> {
  return sidraAssetsDB.getPluginKvSync(unifiedConfigEngine.getActiveVaultId(), pluginId);
}

function writePluginConfig(pluginId: string, nextValue: Record<string, unknown>): boolean {
  sidraAssetsDB.setPluginKvSync(unifiedConfigEngine.getActiveVaultId(), pluginId, nextValue);
  return true;
}

export function createScopedAppFacade(
  manifest: ExtensionManifest,
  registerCleanup: (fn: () => void) => void,
): SidraAppFacade {
  const hasPermission = (permission: ExtensionPermission): boolean =>
    manifest.trustTier === 'core' || manifest.permissions.includes(permission);

  const assertPermission = (permission: ExtensionPermission): void => {
    if (!hasPermission(permission)) throw new PermissionError(manifest.id, permission);
  };

  const track = (disposeFn: () => void): Disposable => {
    const d = toDisposable(disposeFn);
    registerCleanup(() => d.dispose());
    return d;
  };

  return {
    manifest,
    hasPermission,

    vault: {
      getActiveVaultId: () => unifiedConfigEngine.getActiveVaultId(),
      listNodes: () => (assertPermission('vault:read'), useNodeStore.getState().nodes),
      getNodeById: (nodeId) => (assertPermission('vault:read'), useNodeStore.getState().getNode(nodeId) ?? null),
      readNoteContent: (nodeId) =>
        (assertPermission('vault:read'), useNodeStore.getState().getNode(nodeId)?.content ?? null),
      createNote: (name, content, parentId = null) => {
        assertPermission('vault:write');
        const parent = parentId ? useNodeStore.getState().getNode(parentId) : undefined;
        const node: Node = {
          id: `note-${Math.random().toString(36).slice(2, 9)}`,
          name,
          content,
          type: 'file',
          parentId,
          depth: parent ? parent.depth + 1 : 0,
          tags: [],
        };
        useNodeStore.getState().addNode(node);
        return node;
      },
      updateNoteContent: (nodeId, content) => {
        assertPermission('vault:write');
        const existing = useNodeStore.getState().getNode(nodeId);
        if (!existing) return false;
        useNodeStore.getState().updateNode({ ...existing, content });
        return true;
      },
      deleteNote: (nodeId) => {
        assertPermission('vault:write');
        if (!useNodeStore.getState().getNode(nodeId)) return false;
        useNodeStore.getState().deleteNode(nodeId);
        return true;
      },
      readBundleTextAsset: async (relPath) =>
        (assertPermission('vault:read'), sidraBundleService.loadTextAsset(unifiedConfigEngine.getActiveVaultId(), relPath)),
      writeBundleTextAsset: async (relPath, text) => {
        assertPermission('vault:write');
        await sidraBundleService.saveTextAsset(unifiedConfigEngine.getActiveVaultId(), relPath, text);
      },
    },

    workspace: {
      registerView: (d) => (assertPermission('ui:only'), track(viewRegistry.registerView({ ...d, core: false }))),
      registerSidebarDock: (d) =>
        (assertPermission('ui:only'), track(sidebarDockRegistry.registerPanel({ ...d, core: false }))),
      addRibbonIcon: (d) => (assertPermission('ui:only'), track(ribbonRegistry.registerItem({ ...d, core: false }))),
      addStatusBarItem: (d) =>
        (assertPermission('ui:only'), track(statusBarRegistry.registerWidget({ ...d, core: false }))),
      addPaneAction: (d) => (assertPermission('ui:only'), track(paneChromeRegistry.registerPaneAction({ ...d, core: false }))),
      addTopBarWidget: (d) => (assertPermission('ui:only'), track(topBarRegistry.registerSlotItem({ ...d, core: false }))),
      openLeaf: (view, mode) => (assertPermission('ui:only'), useWorkspaceStore.getState().openView(view, mode)),
      openSidebarDock: (panelId, side = 'right') => {
        assertPermission('ui:only');
        if (side === 'left') {
          useUIStore.getState().setActiveLeftTool(panelId as never);
        } else {
          useUIStore.getState().setActiveRightTool(panelId as never);
        }
      },
      layout: {
        setRibbonPosition: (p, v) => (assertPermission('ui:only'), chromeLayoutService.setRibbonPosition(p, v)),
        moveDockPanel: (id, s, v) => (assertPermission('ui:only'), chromeLayoutService.moveDockPanel(id, s, v)),
        setTabStyle: (s, v) => (assertPermission('ui:only'), chromeLayoutService.setTabStyle(s, v)),
        setTabBarPosition: (p, t, v) => (assertPermission('ui:only'), chromeLayoutService.setTabBarPosition(p, t, v)),
        setStatusBarPosition: (p, t, v) =>
          (assertPermission('ui:only'), chromeLayoutService.setStatusBarPosition(p, t, v)),
        setTopBarMode: (m, t, v) => (assertPermission('ui:only'), chromeLayoutService.setTopBarMode(m, t, v)),
      },
    },

    appearance: {
      getTokens: () => ({ ...resolveEffectivePalette() } as unknown as Record<string, string>),
      getActiveConfig: () => unifiedConfigEngine.getActiveConfig().appearance,
      applyThemePreset: (presetId) => {
        assertPermission('ui:only');
        useThemeStore.getState().setPreset(presetId as ThemePresetId);
      },
      registerSnippet: async (name, rawCss) => {
        assertPermission('ui:only');
        await saveVaultCssSnippetFile(unifiedConfigEngine.getActiveVaultId(), name, rawCss);
      },
      onThemeChange: (cb) => track(sdkEventBus.on('theme:change', cb)),
    },

    editor: {
      registerSlashCommand: (d) => (assertPermission('ui:only'), track(editorExtensionRegistry.registerSlashCommand(d))),
      registerMarkdownPostProcessor: (fn) =>
        (assertPermission('ui:only'), track(editorExtensionRegistry.registerPostProcessor(fn))),
      requestMeasure: () => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sidra-editor-measure'));
      },
    },

    graph: {
      registerLayoutSolver: (solver) => (assertPermission('ui:only'), track(graphExtensionRegistry.registerSolver(solver))),
      listLayoutSolvers: () => graphExtensionRegistry.listSolvers(),
      getNodes: () => (assertPermission('graph:read'), useNodeStore.getState().nodes),
      refreshCanvas: () => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sidra-graph-refresh'));
      },
    },

    metadata: {
      getNoteMetadata: (nodeId, content) => {
        assertPermission('metadata:read');
        if (typeof content === 'string') return metadataCache.parse(content);
        const node = useNodeStore.getState().getNode(nodeId);
        return node?.content ? metadataCache.parse(node.content) : null;
      },
      getBacklinks: (nodeId) => {
        assertPermission('metadata:read');
        const store = useNodeStore.getState();
        const target = store.getNode(nodeId);
        return target ? getBacklinksForNode(target, store.nodes, (id) => store.getNodePath(id)) : [];
      },
      registerSchemaProvider: (id, keys) =>
        (assertPermission('metadata:read'), track(metadataExtensionRegistry.registerSchema(id, keys))),
    },

    commands: {
      registerCommand: (desc) => (assertPermission('ui:only'), track(commandRegistry.register(desc))),
      executeCommand: (id) => commandRegistry.execute(id),
      listCommands: () => commandRegistry.list(),
    },

    settings: {
      registerSection: (sec) =>
        (assertPermission('ui:only'), track(extensionSettingsRegistry.register({ ...sec, pluginId: manifest.id }))),
      getPluginConfig: <T extends Record<string, unknown> = Record<string, unknown>>() => readPluginConfig(manifest.id) as T,
      setPluginConfig: (patch) => writePluginConfig(manifest.id, { ...readPluginConfig(manifest.id), ...patch }),
    },

    events: {
      on: (event, handler) => track(sdkEventBus.on(event, handler)),
      emit: (event, payload) => sdkEventBus.emit(event, payload),
    },

    vcs: {
      listSnapshots: async () => {
        assertPermission('vault:read');
        const backups = await getVaultManager().getBackups(unifiedConfigEngine.getActiveVaultId());
        return backups.map((b) => ({ id: b.id, timestamp: Number(b.timestamp ?? 0) }));
      },
      createSnapshot: async () => {
        assertPermission('vault:write');
        await getVaultManager().createBackup(unifiedConfigEngine.getActiveVaultId());
      },
      getSaveStatus: () => useVaultStore.getState().saveStatus,
    },

    storage: {
      get: <T = unknown>(key: string) => readPluginConfig(manifest.id)[key] as T | undefined,
      set: (key, value) => writePluginConfig(manifest.id, { ...readPluginConfig(manifest.id), [key]: value }),
      remove: (key) => {
        const next = readPluginConfig(manifest.id);
        delete next[key];
        return writePluginConfig(manifest.id, next);
      },
      clear: () => writePluginConfig(manifest.id, {}),
    },
  };
}
