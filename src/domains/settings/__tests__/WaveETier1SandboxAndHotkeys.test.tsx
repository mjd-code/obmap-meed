import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_SANDBOX_RPC_METHODS,
  COMMUNITY_WORD_STATS_MANIFEST,
  DeclarativeUiRenderer,
  MAX_DECLARATIVE_UI_DEPTH,
  SANDBOX_IFRAME_CSP,
  SandboxHostSession,
  SandboxedIframeHost,
  buildSandboxedIframeSrcDoc,
  commandRegistry,
  createInMemorySandboxTransport,
  createScopedAppFacade,
  ensureCorePluginsBooted,
  extensionHost,
  getTier1SandboxSession,
  hotkeysEngine,
  keyboardEventToHotkey,
  normalizeHotkeyCombo,
  registerTier1SandboxPlugin,
  validateDeclarativeUiTree,
  type DeclarativeUiNode,
} from '@sidra/sdk';
import { SettingsHub } from '@/domains/settings/components/SettingsHub';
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

const tick = (ms = 15) => new Promise<void>((r) => setTimeout(r, ms));

describe('Wave E (ADR-0022 AC-9): Tier 1 Worker RPC Sandbox, CSP Iframe, Hotkeys & Template Plugin', () => {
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
    useThemeStore.getState().resetTheme();
    useSettingsHubStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useUserPreferencesStore.getState().resetPreferences();
    unifiedConfigEngine.resetForTesting();
    useUIStore.getState().reset();
    useNodeStore.setState({
      nodes: [
        {
          id: 'note-1',
          name: 'Wave E Reference',
          type: 'file',
          parentId: null,
          depth: 0,
          content: 'One two three four five words here.',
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

  it('AC-9 (Broker & Schema): enforces RPC allowlist, PermissionError, Declarative UI depth limits, and transport.terminate()', async () => {
    expect(ALLOWED_SANDBOX_RPC_METHODS.has('vault.listNodes')).toBe(true);
    expect(ALLOWED_SANDBOX_RPC_METHODS.has('supabase.auth')).toBe(false);

    // Reject nesting deeper than MAX_DECLARATIVE_UI_DEPTH (12)
    let deepNode: DeclarativeUiNode = { kind: 'text', content: 'leaf' };
    for (let i = 0; i < MAX_DECLARATIVE_UI_DEPTH; i++) {
      deepNode = { kind: 'stack', children: [deepNode] };
    }
    const depthCheck = validateDeclarativeUiTree(deepNode);
    expect(depthCheck.valid).toBe(false);

    await act(async () => {
      root.render(<DeclarativeUiRenderer tree={deepNode} onAction={vi.fn()} />);
    });
    expect(container.querySelector('[data-testid="declarative-ui-invalid"]')).not.toBeNull();

    // Test Worker RPC allowlist & PermissionError across SandboxHostSession
    const facade = createScopedAppFacade(
      {
        ...COMMUNITY_WORD_STATS_MANIFEST,
        id: 'org.test.rpc-narrow',
        permissions: ['ui:only'],
      },
      () => {},
    );
    const rpcErrors: string[] = [];
    const transport = createInMemorySandboxTransport(async (ctx) => {
      try {
        await ctx.rpc('dangerous.evalRoot');
      } catch (err) {
        rpcErrors.push((err as Error).message);
      }
      try {
        await ctx.rpc('vault.listNodes');
      } catch (err) {
        rpcErrors.push((err as Error).message);
      }
    });
    const session = new SandboxHostSession(facade, transport);
    await tick(30);
    expect(rpcErrors.some((e) => e.includes('ERR_RPC_METHOD_NOT_ALLOWED'))).toBe(true);
    expect(rpcErrors.some((e) => e.includes('PermissionDenied'))).toBe(true);

    // Register via Tier1SandboxLoader and verify session disposal on disable
    const record = await registerTier1SandboxPlugin({
      manifest: {
        ...COMMUNITY_WORD_STATS_MANIFEST,
        id: 'org.test.sandbox-lifecycle',
      },
      surfaceId: 'lifecycle-surface',
      surfaceTitle: 'Lifecycle Surface',
      workerEntry: async (ctx) => {
        ctx.render('lifecycle-surface', {
          kind: 'card',
          title: 'Hello Tier 1',
          children: [{ kind: 'button', actionId: 'ping', label: 'Ping' }],
        });
      },
    });
    await tick(30);
    expect(record.status).toBe('active');
    const activeSession = getTier1SandboxSession('org.test.sandbox-lifecycle');
    expect(activeSession?.isDisposed()).toBe(false);

    extensionHost.disablePlugin('org.test.sandbox-lifecycle');
    expect(activeSession?.isDisposed()).toBe(true);
    expect(getTier1SandboxSession('org.test.sandbox-lifecycle')).toBeNull();
  });

  it('AC-9 (CSP Iframe): uses strict allow-scripts without allow-same-origin, injects CSP meta, and bridges --sidra-* theme tokens', async () => {
    const html = buildSandboxedIframeSrcDoc('<p>Iframe Body</p>');
    expect(html).toContain(SANDBOX_IFRAME_CSP);
    expect(html).toContain('sidra:theme-tokens');

    const receivedActions: Array<{ actionId: string; payload?: unknown }> = [];
    await act(async () => {
      root.render(
        <SandboxedIframeHost
          title="Isolated Frame"
          bodyHtml="<p>Plugin View</p>"
          onAction={(actionId, payload) => receivedActions.push({ actionId, payload })}
        />,
      );
    });

    const iframe = container.querySelector<HTMLIFrameElement>('[data-testid="sandboxed-plugin-iframe"]');
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('sandbox')).toBe('allow-scripts');
    expect(iframe?.getAttribute('sandbox')).not.toContain('allow-same-origin');

    // Spoofed window message whose source != iframe.contentWindow must be ignored
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          source: window,
          data: { type: 'sidra:iframe-action', actionId: 'spoofed' },
        }),
      );
    });
    expect(receivedActions).toHaveLength(0);
  });

  it('HotkeysEngine: normalizes combos, detects conflicts, executes keydown commands, and persists in .sidra/config.json', async () => {
    expect(normalizeHotkeyCombo('shift+mod+b')).toBe('Mod-Shift-B');
    expect(normalizeHotkeyCombo('alt+ctrl+1')).toBe('Ctrl-Alt-1');
    expect(
      keyboardEventToHotkey(
        new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, shiftKey: true }),
      ),
    ).toBe('Mod-Shift-K');

    const runs: string[] = [];
    const u1 = commandRegistry.register({
      id: 'test.alpha',
      title: 'Alpha Cmd',
      defaultHotkey: 'Mod-Shift-A',
      callback: () => {
        runs.push('alpha');
      },
    });
    const u2 = commandRegistry.register({
      id: 'test.beta',
      title: 'Beta Cmd',
      defaultHotkey: 'Mod-Shift-B',
      callback: () => {
        runs.push('beta');
      },
    });

    // Rebind test.beta onto Mod-Shift-A -> conflict detected cleanly
    hotkeysEngine.setHotkey('test.beta', 'mod+shift+a');
    expect(useUserPreferencesStore.getState().preferences.hotkeys['test.beta']).toBe('Mod-Shift-A');
    expect(unifiedConfigEngine.getActiveConfig().extensions.hotkeys['test.beta']).toBe('Mod-Shift-A');
    expect(hotkeysEngine.detectConflicts()['Mod-Shift-A']).toEqual(['test.alpha', 'test.beta']);

    // Rebind test.alpha -> Mod-Alt-X and invoke via window keydown listener
    hotkeysEngine.setHotkey('test.alpha', 'mod+alt+x');
    const detach = hotkeysEngine.attachWindowListener();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', ctrlKey: true, altKey: true, bubbles: true }));
    await tick(10);
    expect(runs).toEqual(['alpha']);

    // Plain key inside INPUT must be ignored by hotkeysEngine
    const input = document.createElement('input');
    document.body.appendChild(input);
    hotkeysEngine.setHotkey('test.beta', 'P');
    const handledInInput = hotkeysEngine.handleKeyDown(
      Object.assign(new KeyboardEvent('keydown', { key: 'p', bubbles: true }), {}),
    );
    expect(handledInInput).toBe(true); // dispatched on window without input target
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
    expect(runs).toEqual(['alpha', 'beta']); // input event ignored
    input.remove();

    hotkeysEngine.resetAllHotkeys();
    expect(useUserPreferencesStore.getState().preferences.hotkeys).toEqual({});
    expect(unifiedConfigEngine.getActiveConfig().extensions.hotkeys).toEqual({});
    detach();
    u1();
    u2();
  });

  it('Template Plugin + #custom-hotkeys in SettingsHub: loads Tier 1 Word Stats, rounds trip RPC action, edits hotkey & suspends in Safe Mode', async () => {
    expect(SETTINGS_CATALOG).toHaveLength(16);
    expect(SETTINGS_CATEGORIES.map((c) => [c.id, c.count])).toEqual([
      ['setup', 1],
      ['personal', 8],
      ['vault', 7],
    ]);
    expect(searchSettingsCatalog('#custom-hotkeys')[0]?.matchedSection?.id).toBe('custom-hotkeys');

    await ensureCorePluginsBooted();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="vault_advanced" />
        </MemoryRouter>,
      );
      await tick(20);
    });

    const loadTemplateBtn = container.querySelector<HTMLButtonElement>('[data-testid="load-tier1-template-plugin"]');
    expect(loadTemplateBtn).not.toBeNull();

    await act(async () => {
      loadTemplateBtn!.click();
      await tick(40);
    });

    expect(container.querySelector('[data-extension-card="org.sidra.community.word-stats"]')).not.toBeNull();
    expect(container.querySelector('[data-extension-settings-section="ext-word-stats"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="declarative-ui-root"]')?.textContent).toContain('500');
    expect(container.querySelector('[data-testid="declarative-ui-root"]')?.textContent).toContain('7'); // 7 words in note-1
    expect(container.querySelector('[data-testid="sandboxed-plugin-iframe"]')?.getAttribute('sandbox')).toBe('allow-scripts');

    // Interactive worker round-trip: click "+100 Goal" declarative button -> storage + UI update to 600
    const bumpBtn = container.querySelector<HTMLButtonElement>('[data-declarative-action="word-stats:bump-goal"]');
    expect(bumpBtn).not.toBeNull();
    await act(async () => {
      bumpBtn!.click();
      await tick(40);
    });
    expect(container.querySelector('[data-testid="declarative-ui-root"]')?.textContent).toContain('600');
    expect(
      sidraAssetsDB.getPluginKvSync(
        unifiedConfigEngine.getActiveVaultId(),
        'org.sidra.community.word-stats',
      )?.wordGoal,
    ).toBe(600);

    // Customize hotkey inside dedicated personal_keyboard (#custom-hotkeys) UI
    await act(async () => {
      const { useSettingsHubStore } = await import('@/domains/settings/shared/stores/useSettingsHubStore');
      useSettingsHubStore.getState().selectSettings('personal_keyboard');
      await tick(20);
    });
    expect(container.querySelector('#custom-hotkeys')).not.toBeNull();

    const hotkeyInput = container.querySelector<HTMLInputElement>('[data-hotkey-input="word-stats.recount"]');
    const hotkeySave = container.querySelector<HTMLButtonElement>('[data-hotkey-save="word-stats.recount"]');
    expect(hotkeyInput).not.toBeNull();
    expect(hotkeySave).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(hotkeyInput!, 'mod+alt+r');
      hotkeyInput!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      hotkeySave!.click();
      await tick(20);
    });
    expect(useUserPreferencesStore.getState().preferences.hotkeys['word-stats.recount']).toBe('Mod-Alt-R');
    expect(unifiedConfigEngine.getActiveConfig().extensions.hotkeys['word-stats.recount']).toBe('Mod-Alt-R');

    // Safe Mode inside vault_advanced suspends Tier 1 plugin & terminates its Worker session cleanly
    await act(async () => {
      const { useSettingsHubStore } = await import('@/domains/settings/shared/stores/useSettingsHubStore');
      useSettingsHubStore.getState().selectSettings('vault_advanced');
      await tick(20);
    });
    const safeModeBtn = container.querySelector<HTMLButtonElement>('[data-testid="safe-mode-toggle"]');
    await act(async () => {
      safeModeBtn!.click();
      await tick(30);
    });
    expect(extensionHost.getRecord('org.sidra.community.word-stats')?.status).toBe('safe-mode-suspended');
    expect(getTier1SandboxSession('org.sidra.community.word-stats')).toBeNull();
    expect(container.querySelector('[data-extension-settings-section="ext-word-stats"]')).toBeNull();
  });
});
