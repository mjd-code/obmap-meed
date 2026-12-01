import fs from 'node:fs';
import path from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CORE_PLUGIN_MANIFESTS,
  PermissionError,
  SidraPlugin,
  commandRegistry,
  editorExtensionRegistry,
  ensureCorePluginsBooted,
  extensionHost,
  extensionSettingsRegistry,
  graphExtensionRegistry,
  metadataExtensionRegistry,
  validateExtensionManifest,
} from '@sidra/sdk';
import { SettingsHub } from '@/domains/settings/components/SettingsHub';
import { apiKeyService, EXTERNAL_API_FROZEN } from '@/domains/settings/shared/api/ApiKeyService';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useSettingsHubStore } from '@/domains/settings/shared/stores/useSettingsHubStore';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { sidraAssetsDB } from '@/domains/vault/shared/api/SidraAssetsDB';
import {
  SETTINGS_CATALOG,
  SETTINGS_CATEGORIES,
  searchSettingsCatalog,
} from '@/domains/settings/shared/utils/settingsCatalog';
import { SidebarPanel } from '@/domains/workspace/components/WorkspaceSidebarPanel';
import {
  ribbonRegistry,
  sidebarDockRegistry,
  statusBarRegistry,
  topBarRegistry,
  viewRegistry,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import { useNodeStore, useUIStore, useVaultStore } from '@/global/stores';

const STABLE_AUTH = vi.hoisted(() => ({
  user: null,
  session: null,
  profile: null,
  loading: false,
  signOut: async () => {},
  updatePassword: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
  deleteAccount: async () => ({ error: null }),
  refreshProfile: async () => {},
}));

vi.mock('@/domains/auth/shared/hooks/useAuth', () => ({
  useAuth: () => STABLE_AUTH,
}));

describe('Wave D (ADR-0022): @sidra/sdk v1 Domain Facades, ExtensionHost, Safe Mode & 6 Core Plugins', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(async () => {
    localStorage.clear();
    await sidraAssetsDB.clearAll();
    extensionHost.resetForTesting(true);
    useThemeStore.getState().resetTheme();
    useSettingsHubStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useUserPreferencesStore.getState().resetPreferences();
    unifiedConfigEngine.resetForTesting();
    useUIStore.getState().reset();
    useNodeStore.setState({
      nodes: [
        {
          id: 'note-alpha',
          name: 'Alpha Note',
          type: 'file',
          parentId: null,
          depth: 0,
          content: '# Alpha\nLinks to [[Beta Note]] #sdk',
          tags: ['sdk'],
        },
      ],
      selectedNode: null,
    });
    useVaultStore.setState({ currentVaultId: null, saveStatus: 'idle' });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    extensionHost.resetForTesting(true);
    container.remove();
    vi.restoreAllMocks();
  });

  it('AC-7: validates Zod+SPDX manifests, enforces PermissionBroker + Invariant #2, and auto-disposes 11 facades on unload/vault switch', async () => {
    expect(
      validateExtensionManifest({
        id: 'Bad ID!',
        name: 'Broken',
        version: 'not-semver',
        license: '',
        author: 'A',
      }).valid,
    ).toBe(false);

    // Register plugin with only `ui:only` -> privileged calls must throw PermissionError
    await extensionHost.registerPlugin(
      {
        id: 'org.test.restricted',
        name: 'Restricted UI Plugin',
        version: '1.0.0',
        kind: 'plugin',
        sdkVersion: '^1.0.0',
        trustTier: 'sandboxed',
        license: 'MIT',
        author: 'Test Author',
        permissions: ['ui:only'],
      },
      (app) => {
        expect(() => app.vault.listNodes()).toThrow(PermissionError);
        expect(() => app.vault.createNote('X', 'Y')).toThrow(PermissionError);
        expect(() => app.metadata.getNoteMetadata('note-alpha')).toThrow(PermissionError);
        expect(() => app.graph.getNodes()).toThrow(PermissionError);
        // Invariant #2: physics simulation prohibited via app.graph
        expect(() =>
          app.graph.registerLayoutSolver({
            id: 'illegal-physics',
            label: 'Illegal Continuous Physics',
            deterministic: false,
            continuousSimulation: true,
            solve: () => new Map(),
          }),
        ).toThrow(/Invariant#2/);
      },
    );

    // Full multi-facade plugin + auto-disposal verification
    const eventHits: string[] = [];
    class MultiFacadePlugin extends SidraPlugin {
      onload(): void {
        this.addCommand({
          id: 'multi.ping',
          title: 'Multi Ping',
          callback: () => {
            this.app.storage.set('pinged', true);
          },
        });
        this.addRibbonIcon({ id: 'multi-ribbon', label: 'Multi', zone: 'top', kind: 'command' });
        this.registerView({
          type: 'multi-view',
          displayText: 'Multi View',
          Component: () => <div>Multi</div>,
        });
        this.registerSidebarDock({ id: 'multi-dock', title: 'Multi Dock', defaultSide: 'right' });
        this.addStatusBarItem({ id: 'multi-status', zone: 'left', label: 'Multi Status', order: 77 });
        this.addTopBarWidget({ id: 'multi-topbar', zone: 'center', label: 'Multi Top', order: 77 });
        this.register(this.app.editor.registerSlashCommand({ id: 'multi-slash', label: '/multi', execute: () => '/done' }));
        this.register(
          this.app.graph.registerLayoutSolver({
            id: 'multi-tree',
            label: 'Multi Tree',
            deterministic: true,
            solve: () => new Map(),
          }),
        );
        this.register(this.app.metadata.registerSchemaProvider('multi-schema', ['title']));
        this.registerAppEvent('layout:change', (p) => eventHits.push(p.reason));

        expect(this.app.vault.listNodes()).toHaveLength(1);
        expect(this.app.metadata.getNoteMetadata('note-alpha')?.tags).toContain('sdk');
        expect(Object.keys(this.app.appearance.getTokens()).length).toBeGreaterThan(0);
        expect(this.app.vcs.getSaveStatus()).toBe('idle');
      }
    }

    await extensionHost.registerPlugin(
      {
        id: 'org.test.multi',
        name: 'Multi Facade Plugin',
        version: '1.2.0',
        kind: 'plugin',
        sdkVersion: '^1.0.0',
        trustTier: 'trusted',
        license: 'MIT',
        author: 'Sidra Test',
        permissions: ['ui:only', 'vault:read', 'vault:write', 'metadata:read', 'graph:read'],
        contributes: { commands: [{ id: 'multi.ping', title: 'Multi Ping' }] },
        attribution: { repository: 'https://example.org/multi', adoptedFrom: null },
      },
      (app, manifest) => new MultiFacadePlugin(app, manifest),
    );

    expect(viewRegistry.hasView('multi-view')).toBe(true);
    expect(sidebarDockRegistry.getPanel('multi-dock')).toBeDefined();
    expect(ribbonRegistry.listAllItems().some((i) => i.id === 'multi-ribbon')).toBe(true);
    expect(statusBarRegistry.listAllWidgets().some((w) => w.id === 'multi-status')).toBe(true);
    expect(topBarRegistry.getSlotItems('center').some((s) => s.id === 'multi-topbar')).toBe(true);
    expect(editorExtensionRegistry.listSlashCommands().some((c) => c.id === 'multi-slash')).toBe(true);
    expect(graphExtensionRegistry.listSolvers().some((s) => s.id === 'multi-tree')).toBe(true);
    expect(metadataExtensionRegistry.listSchemas().some((s) => s.id === 'multi-schema')).toBe(true);

    await commandRegistry.execute('multi.ping');
    expect(
      sidraAssetsDB.getPluginKvSync(unifiedConfigEngine.getActiveVaultId(), 'org.test.multi'),
    ).toEqual({
      pinged: true,
    });
    expect(
      'extensions' in
        (unifiedConfigEngine.getActiveManifest() as unknown as Record<string, unknown>),
    ).toBe(false);

    // Core Absorption eligibility & promotion
    expect(extensionHost.promoteToCoreAdopted('org.test.multi').ok).toBe(true);
    expect(extensionHost.getRecord('org.test.multi')?.manifest.trustTier).toBe('core');

    // Vault switch disposes old registrations cleanly and re-hydrates active plugin
    await extensionHost.notifyVaultSwitched('vault-next');
    expect(extensionHost.getRecord('org.test.multi')?.activeVaultId).toBe(
      unifiedConfigEngine.getActiveVaultId(),
    );

    // Unregister disposes 100% of plugin registrations
    extensionHost.unregisterPlugin('org.test.multi');
    expect(viewRegistry.hasView('multi-view')).toBe(false);
    expect(sidebarDockRegistry.getPanel('multi-dock')).toBeUndefined();
    expect(ribbonRegistry.listAllItems().some((i) => i.id === 'multi-ribbon')).toBe(false);
    expect(statusBarRegistry.listAllWidgets().some((w) => w.id === 'multi-status')).toBe(false);
    expect(editorExtensionRegistry.listSlashCommands().some((c) => c.id === 'multi-slash')).toBe(false);
    expect(graphExtensionRegistry.listSolvers().some((s) => s.id === 'multi-tree')).toBe(false);
    expect(metadataExtensionRegistry.listSchemas().some((s) => s.id === 'multi-schema')).toBe(false);
    expect(eventHits).toHaveLength(0);
  });

  it('AC-8 & AC-10: quarantines crashing plugins, purifies corePlugins via app.* facade without toy Math.cos solver, and freezes ApiKeyService', async () => {
    const corePluginsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/sdk/corePlugins.ts'),
      'utf8',
    );
    expect(corePluginsSrc).not.toMatch(/useUIStore/);
    expect(corePluginsSrc).not.toMatch(/Math\.cos/);

    expect(EXTERNAL_API_FROZEN).toBe(true);
    const frozenRes = await apiKeyService.createApiKey('CI Token', ['read']);
    expect(frozenRes.data).toBeNull();
    expect(frozenRes.error?.message).toMatch(/frozen/i);

    await ensureCorePluginsBooted();
    for (const coreManifest of CORE_PLUGIN_MANIFESTS) {
      expect(extensionHost.getRecord(coreManifest.id)?.status).toBe('active');
    }
    expect(graphExtensionRegistry.listSolvers().some((s) => s.id === 'core-deterministic-mindmap')).toBe(false);

    // Core Backlinks/Outline route exclusively via app.workspace.openSidebarDock
    await commandRegistry.execute('core.backlinks.open');
    expect(useUIStore.getState().activeRightTool).toBe('backlinks');
    await commandRegistry.execute('core.outline.open');
    expect(useUIStore.getState().activeRightTool).toBe('outline');

    // Deactivating core.deep-explorer genuinely unregisters its command & reflects active status
    expect(extensionHost.isPluginActive('core.deep-explorer')).toBe(true);
    expect(commandRegistry.list().some((c) => c.id === 'core.deep-explorer.open')).toBe(true);
    extensionHost.deactivatePlugin('core.deep-explorer');
    expect(extensionHost.isPluginActive('core.deep-explorer')).toBe(false);
    expect(commandRegistry.list().some((c) => c.id === 'core.deep-explorer.open')).toBe(false);
    await extensionHost.activatePlugin('core.deep-explorer');
    expect(extensionHost.isPluginActive('core.deep-explorer')).toBe(true);
    expect(commandRegistry.list().some((c) => c.id === 'core.deep-explorer.open')).toBe(true);

    let shouldCrash = true;
    await extensionHost.registerPlugin(
      {
        id: 'org.test.flaky',
        name: 'Flaky Extension',
        version: '0.1.0',
        kind: 'plugin',
        sdkVersion: '^1.0.0',
        trustTier: 'sandboxed',
        license: 'MIT',
        author: 'Community',
        permissions: ['ui:only'],
      },
      (app) => {
        app.commands.registerCommand({ id: 'flaky.cmd', title: 'Flaky Cmd', callback: () => {} });
        if (shouldCrash) throw new Error('Startup exploded');
      },
    );

    const crashed = extensionHost.getRecord('org.test.flaky');
    expect(crashed?.status).toBe('quarantined');
    expect(crashed?.crashCount).toBe(1);
    expect(crashed?.lastError).toContain('Startup exploded');
    // Partial command registered before crash must be auto-disposed
    expect(commandRegistry.list().some((c) => c.id === 'flaky.cmd')).toBe(false);

    // Clear Quarantine recovers once underlying crash is resolved
    shouldCrash = false;
    expect(await extensionHost.clearQuarantine('org.test.flaky')).toBe(true);
    expect(extensionHost.getRecord('org.test.flaky')?.status).toBe('active');

    // Safe Mode suspends non-core extensions while keeping 6 First-Party Core Plugins active
    await extensionHost.setSafeMode(true);
    expect(unifiedConfigEngine.getActiveConfig().extensions.safe_mode).toBe(true);
    expect(extensionHost.getRecord('org.test.flaky')?.status).toBe('safe-mode-suspended');
    for (const coreManifest of CORE_PLUGIN_MANIFESTS) {
      expect(extensionHost.getRecord(coreManifest.id)?.status).toBe('active');
    }

    await extensionHost.setSafeMode(false);
    expect(extensionHost.getRecord('org.test.flaky')?.status).toBe('active');
  });

  it('settings-hub AC-6: mounts/unmounts plugin sections in Dual Navigator without changing 16-item catalog counts', async () => {
    expect(SETTINGS_CATALOG).toHaveLength(16);
    expect(SETTINGS_CATEGORIES.map((c) => [c.id, c.count])).toEqual([
      ['setup', 1],
      ['personal', 8],
      ['vault', 7],
    ]);

    await ensureCorePluginsBooted();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <div className="flex h-[600px]">
            <div className="flex-1 min-w-0">
              <SettingsHub mode="workspace_tab" active="vault_advanced" />
            </div>
            <SidebarPanel side="right" activeTool="settings" onClose={vi.fn()} />
          </div>
        </MemoryRouter>,
      );
    });

    expect(container.querySelector('#extension-host-manager')).not.toBeNull();
    expect(container.querySelectorAll('[data-core-plugin-id]')).toHaveLength(6);

    // Click Sideload Demo Plugin -> mounts dynamic #ext-citation-format section + Right Sidebar nav item
    const sideloadBtn = container.querySelector<HTMLButtonElement>('[data-testid="sideload-demo-plugin"]');
    expect(sideloadBtn).not.toBeNull();
    await act(async () => {
      sideloadBtn!.click();
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.querySelector('[data-extension-card="org.example.citation-helper"]')).not.toBeNull();
    expect(container.querySelector('[data-extension-settings-section="ext-citation-format"]')).not.toBeNull();
    expect(container.querySelector('[data-ext-setting-nav="ext-citation-format"]')).not.toBeNull();
    expect(extensionSettingsRegistry.getSectionsForSubSetting('vault_advanced')).toHaveLength(1);
    expect(searchSettingsCatalog('#ext-citation-format')[0]?.matchedSection?.id).toBe('ext-citation-format');

    // Toggle Safe Mode -> suspends sideload plugin and removes dynamic Settings section cleanly
    const safeModeBtn = container.querySelector<HTMLButtonElement>('[data-testid="safe-mode-toggle"]');
    expect(safeModeBtn).not.toBeNull();
    await act(async () => {
      safeModeBtn!.click();
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(safeModeBtn?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[data-extension-settings-section="ext-citation-format"]')).toBeNull();
    expect(container.querySelector('[data-ext-setting-nav="ext-citation-format"]')).toBeNull();
  });
});
