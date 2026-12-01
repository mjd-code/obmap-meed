import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsHub } from '@/domains/settings/components/SettingsHub';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/configIndex';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { useSettingsHubStore } from '@/domains/settings/shared/stores/useSettingsHubStore';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useThemeStore } from '@/domains/settings/shared/stores/useThemeStore';
import { searchSettingsCatalog } from '@/domains/settings/shared/utils/settingsCatalog';
import { WorkspaceGlobalHeader } from '@/domains/workspace/components/WorkspaceGlobalHeader';
import { WorkspaceGroup as WorkspaceGroupView } from '@/domains/workspace/components/WorkspaceGroup';
import { IconRibbon } from '@/domains/workspace/components/WorkspaceIconRibbon';
import { SidebarPanel } from '@/domains/workspace/components/WorkspaceSidebarPanel';
import { StatusBar } from '@/domains/workspace/components/WorkspaceStatusBar';
import { LeafView } from '@/domains/workspace/components/WorkspaceViewRegistry';
import { WorkspaceShell } from '@/domains/workspace/WorkspaceOrchestrator';
import { chromeLayoutService } from '@/domains/workspace/shared/api/ChromeLayoutService';
import {
  paneChromeRegistry,
  ribbonRegistry,
  sidebarDockRegistry,
  statusBarRegistry,
  topBarRegistry,
  viewRegistry,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import {
  createGroup,
  createLeaf,
  useWorkspaceStore,
} from '@/domains/workspace/shared/stores/useWorkspaceStore';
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

describe('Wave C: Composable Workspace Chrome & 6 Dynamic UI Registries', () => {
  let container: HTMLDivElement;
  let root: Root;
  const disposers: Array<() => void> = [];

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

  beforeEach(() => {
    localStorage.clear();
    useThemeStore.getState().resetTheme();
    useSettingsHubStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
    useUIStore.getState().reset();
    useNodeStore.setState({ nodes: [], selectedNode: null });
    useVaultStore.setState({ currentVaultId: null, saveStatus: 'idle' });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    while (disposers.length > 0) {
      disposers.pop()?.();
    }
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('AC-1 & AC-6: registers & disposes dynamic extensions across all 6 UI registries with ErrorBoundary isolation', async () => {
    const consoleErr = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onRibbonClick = vi.fn();

    disposers.push(
      viewRegistry.registerView({
        type: 'custom-kanban',
        displayText: 'Custom Kanban',
        Component: ({ leaf }) => <div data-testid="custom-view-ok">{leaf.view.title}</div>,
      }),
      viewRegistry.registerView({
        type: 'custom-crash',
        displayText: 'Crashing View',
        Component: () => {
          throw new Error('Custom view boom');
        },
      }),
      sidebarDockRegistry.registerPanel({
        id: 'custom-dock',
        title: 'Bookmarks',
        defaultSide: 'right',
        render: () => <div data-testid="custom-dock-ok">Bookmarks Body</div>,
      }),
      ribbonRegistry.registerItem({
        id: 'custom-ribbon-cmd',
        label: 'Custom Command',
        title: 'Custom Command',
        zone: 'top',
        kind: 'command',
        onClick: onRibbonClick,
      }),
      topBarRegistry.registerSlotItem({
        id: 'custom-topbar-pill',
        zone: 'center',
        label: 'Sync Pill',
        order: 99,
        render: () => <span data-testid="custom-topbar-ok">Extension Slot</span>,
      }),
      paneChromeRegistry.registerPaneAction({
        id: 'custom-pane-action',
        label: 'Focus Note',
        title: 'Focus Note',
        order: 99,
        render: ({ groupId }) => <button type="button" data-testid="custom-pane-ok">{groupId}</button>,
      }),
      statusBarRegistry.registerWidget({
        id: 'custom-status-widget',
        zone: 'right',
        label: 'Pomodoro',
        order: 99,
        render: () => <span data-testid="custom-status-ok">25:00</span>,
      }),
      statusBarRegistry.registerWidget({
        id: 'crash-status-widget',
        zone: 'left',
        label: 'Broken Widget',
        order: 99,
        render: () => {
          throw new Error('Widget crash');
        },
      }),
    );

    const group = createGroup([
      createLeaf({ type: 'custom-kanban', title: 'Kanban Board' }),
      createLeaf({ type: 'custom-crash', title: 'Broken View' }),
    ]);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <WorkspaceGlobalHeader />
          <IconRibbon activeTool="files" onToolSelect={vi.fn()} />
          <WorkspaceGroupView group={group} isActive />
          <LeafView leaf={group.leaves[1]} isActive />
          <SidebarPanel side="right" activeTool="custom-dock" onClose={vi.fn()} onSelectDockPanel={vi.fn()} />
          <StatusBar />
        </MemoryRouter>,
      );
    });

    expect(container.querySelector('[data-testid="custom-topbar-ok"]')?.textContent).toBe('Extension Slot');
    expect(container.querySelector('[data-testid="custom-view-ok"]')?.textContent).toBe('Kanban Board');
    expect(container.querySelector('[data-testid="chrome-error-view-custom-crash"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="custom-dock-ok"]')?.textContent).toBe('Bookmarks Body');
    expect(container.querySelector('[data-testid="custom-pane-ok"]')?.textContent).toBe(group.id);
    expect(container.querySelector('[data-testid="custom-status-ok"]')?.textContent).toBe('25:00');
    expect(container.querySelector('[data-testid="chrome-error-statusbar-crash-status-widget"]')).not.toBeNull();

    const ribbonBtn = container.querySelector<HTMLButtonElement>('[data-ribbon-item-id="custom-ribbon-cmd"]');
    expect(ribbonBtn).not.toBeNull();
    await act(async () => {
      ribbonBtn!.click();
    });
    expect(onRibbonClick).toHaveBeenCalledTimes(1);

    // Trigger all disposers -> custom surfaces disappear reactively
    await act(async () => {
      while (disposers.length > 0) disposers.pop()?.();
    });
    expect(container.querySelector('[data-testid="custom-topbar-ok"]')).toBeNull();
    expect(container.querySelector('[data-ribbon-item-id="custom-ribbon-cmd"]')).toBeNull();
    expect(container.querySelector('[data-testid="custom-pane-ok"]')).toBeNull();
    expect(container.querySelector('[data-testid="custom-status-ok"]')).toBeNull();
    consoleErr.mockRestore();
  });

  it('AC-2: relocates Ribbon (left/right/top/bottom/hidden) & StatusBar (bottom/top/floating/hidden) in WorkspaceShell and persists config', async () => {
    const emptyLeaf = createLeaf({ type: 'empty', title: 'Clean Leaf' });
    useWorkspaceStore.setState({
      root: createGroup([emptyLeaf]),
      activeGroupId: null,
    });
    await act(async () => {
      unifiedConfigEngine.hydrateBootSync();
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/editor']}>
          <WorkspaceShell />
        </MemoryRouter>,
      );
    });

    // Default: ribbon=left, statusbar=bottom
    let shell = container.querySelector('[data-shell-ribbon-position]');
    expect(shell?.getAttribute('data-shell-ribbon-position')).toBe('left');
    expect(shell?.getAttribute('data-shell-statusbar-position')).toBe('bottom');
    expect(container.querySelector('[data-ribbon-position="left"]')).not.toBeNull();
    expect(container.querySelector('[data-statusbar-position="bottom"]')).not.toBeNull();

    // Move ribbon -> right, statusbar -> top
    await act(async () => {
      chromeLayoutService.setRibbonPosition('right');
      chromeLayoutService.setStatusBarPosition('top');
    });
    shell = container.querySelector('[data-shell-ribbon-position]');
    expect(container.querySelector('[data-ribbon-position="right"]')).not.toBeNull();
    expect(container.querySelector('[data-statusbar-position="top"]')).not.toBeNull();
    expect(unifiedConfigEngine.getActiveConfig().appearance.chrome.desktop.ribbon_position).toBe('right');
    expect(unifiedConfigEngine.getActiveConfig().appearance.chrome.desktop.status_bar_position).toBe('top');

    // Move ribbon -> top & statusbar -> floating, then hide both
    await act(async () => {
      chromeLayoutService.setRibbonPosition('top');
      chromeLayoutService.setStatusBarPosition('floating');
    });
    expect(container.querySelector('[data-ribbon-position="top"]')).not.toBeNull();
    expect(container.querySelector('[data-statusbar-position="floating"]')).not.toBeNull();

    await act(async () => {
      chromeLayoutService.setRibbonPosition('hidden');
      chromeLayoutService.setStatusBarPosition('hidden');
    });
    expect(container.querySelector('[data-ribbon-position]')).toBeNull();
    expect(container.querySelector('[data-statusbar-position]')).toBeNull();
  });

  it('AC-3: renders Multi-Tab Docks, switches to Backlinks/Outline panels, and moves panels Left <-> Right', async () => {
    useNodeStore.setState({
      nodes: [
        {
          id: 'note-1',
          name: 'Architecture Note',
          type: 'file',
          parentId: null,
          content: '# Heading One\n## Sub Section\nRef [[Target]]',
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'note-2',
          name: 'Referrer Note',
          type: 'file',
          parentId: null,
          content: 'Links to [[Architecture Note]]',
          createdAt: '',
          updatedAt: '',
        },
      ],
      selectedNode: {
        id: 'note-1',
        name: 'Architecture Note',
        type: 'file',
        parentId: null,
        content: '# Heading One\n## Sub Section\nRef [[Target]]',
        createdAt: '',
        updatedAt: '',
      },
    });

    const onSelectLeft = vi.fn((id: string) => useUIStore.getState().setActiveTool(id));
    const onSelectRight = vi.fn((id: string) => useUIStore.getState().setActiveRightTool(id));

    await act(async () => {
      root.render(
        <MemoryRouter>
          <SidebarPanel
            side="left"
            activeTool="files"
            onClose={vi.fn()}
            onSelectDockPanel={onSelectLeft}
          />
          <SidebarPanel
            side="right"
            activeTool="backlinks"
            nodes={useNodeStore.getState().nodes}
            selectedNode={useNodeStore.getState().selectedNode}
            onClose={vi.fn()}
            onSelectDockPanel={onSelectRight}
          />
        </MemoryRouter>,
      );
    });

    expect(container.querySelector('[data-testid="dock-tabs-left"] [data-dock-tab="files"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="dock-tabs-right"] [data-dock-tab="backlinks"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="dock-tabs-right"] [data-dock-tab="outline"]')).not.toBeNull();

    // Switch right dock to outline
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-dock-tab="outline"]')?.click();
    });
    expect(onSelectRight).toHaveBeenCalledWith('outline');

    // Re-render right dock on activeTool='outline' -> verifies Outline headings render
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SidebarPanel
            side="right"
            activeTool="outline"
            nodes={useNodeStore.getState().nodes}
            selectedNode={useNodeStore.getState().selectedNode}
            onClose={vi.fn()}
            onSelectDockPanel={onSelectRight}
          />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Heading One');
    expect(container.textContent).toContain('Sub Section');

    // Move outline from right dock -> left dock via button in SidebarPanel header
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="move-dock-panel-outline"]')?.click();
    });
    const chrome = unifiedConfigEngine.getActiveConfig().appearance.chrome.desktop;
    expect(chrome.left_dock_panels).toContain('outline');
    expect(chrome.right_dock_panels).not.toContain('outline');
  });

  it('AC-4: switches tab_bar_position & tab_style including Sliding Panes (stacked)', async () => {
    const leaf1 = createLeaf({ type: 'empty', title: 'First Note' });
    const leaf2 = createLeaf({ type: 'empty', title: 'Second Note' });
    const group = createGroup([leaf1, leaf2]);
    useWorkspaceStore.setState({ root: group, activeGroupId: group.id });

    await act(async () => {
      chromeLayoutService.setTabBarPosition('bottom');
      chromeLayoutService.setTabStyle('pills');
    });

    function LiveWorkspaceGroup() {
      const liveGroup = useWorkspaceStore((s) => s.getActiveGroup());
      return liveGroup ? <WorkspaceGroupView group={liveGroup} isActive /> : null;
    }

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LiveWorkspaceGroup />
        </MemoryRouter>,
      );
    });

    const groupEl = container.querySelector('[data-tab-bar-position]');
    expect(groupEl?.getAttribute('data-tab-bar-position')).toBe('bottom');
    expect(groupEl?.getAttribute('data-tab-style')).toBe('pills');
    expect(container.querySelector('[data-testid="workspace-tab-bar"]')).not.toBeNull();

    // Switch to stacked Sliding Panes
    await act(async () => {
      chromeLayoutService.setTabStyle('stacked');
    });
    expect(container.querySelector('[data-tab-style="stacked"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="sliding-panes-container"]')).not.toBeNull();
    const secondSpine = container.querySelector<HTMLButtonElement>(`[data-sliding-pane-spine="${leaf2.id}"]`);
    expect(secondSpine).not.toBeNull();
    await act(async () => {
      secondSpine!.click();
    });
    expect(useWorkspaceStore.getState().getActiveLeaf()?.id).toBe(leaf2.id);
    expect(secondSpine?.getAttribute('aria-pressed')).toBe('true');

    // Hide tab bar -> middlebar tab strip unmounts cleanly
    await act(async () => {
      chromeLayoutService.setTabBarPosition('hidden');
    });
    expect(container.querySelector('[data-testid="workspace-tab-bar"]')).toBeNull();
  });

  it('AC-5: supports TopBar full / compact / auto-hide / hidden Zen Mode reveal pill', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <WorkspaceGlobalHeader />
        </MemoryRouter>,
      );
    });

    expect(container.querySelector('header[data-topbar-mode="full"]')).not.toBeNull();

    await act(async () => {
      chromeLayoutService.setTopBarMode('compact');
    });
    expect(container.querySelector('header[data-topbar-mode="compact"]')?.className).toContain('h-9');

    await act(async () => {
      chromeLayoutService.setTopBarMode('auto-hide');
    });
    expect(container.querySelector('header[data-topbar-mode="auto-hide"]')?.className).toContain('opacity-0');

    await act(async () => {
      chromeLayoutService.setTopBarMode('hidden');
    });
    const zenReveal = container.querySelector('[data-testid="topbar-zen-reveal"]');
    expect(zenReveal?.getAttribute('data-topbar-mode')).toBe('hidden');

    // Clicking the reveal button restores full topbar
    await act(async () => {
      zenReveal?.querySelector('button')?.click();
    });
    expect(container.querySelector('header[data-topbar-mode="full"]')).not.toBeNull();
  });

  it('AC-6: toggles and reorders StatusBar widgets across left / center / right zones', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <StatusBar />
        </MemoryRouter>,
      );
    });

    expect(container.querySelector('[data-statusbar-zone="left"]')).not.toBeNull();
    expect(container.querySelector('[data-statusbar-zone="center"] [data-statusbar-widget="active-mode-preset"]')).not.toBeNull();
    expect(container.querySelector('[data-statusbar-zone="right"] [data-statusbar-widget="save-status"]')).not.toBeNull();
    expect(container.querySelector('[data-statusbar-zone="right"] [data-statusbar-widget="network-status"]')).not.toBeNull();

    // Hide save-status and reorder network-status before save-status
    await act(async () => {
      chromeLayoutService.toggleStatusBarWidget('save-status', false);
      chromeLayoutService.reorderStatusBarWidget('network-status', 'up');
    });
    expect(container.querySelector('[data-statusbar-widget="save-status"]')).toBeNull();
    expect(unifiedConfigEngine.getActiveConfig().appearance.chrome.desktop.status_bar_hidden).toContain('save-status');
  });

  it('AC-7 & settings-hub AC-5: mounts #workspace-chrome in SettingsHub, indexes search, and persists layout edits', async () => {
    const searchHits = searchSettingsCatalog('stacked');
    expect(searchHits.some((h) => h.sub.id === 'personal_layout')).toBe(true);
    const chromeHits = searchSettingsCatalog('#workspace-chrome');
    expect(chromeHits[0]?.matchedSection?.id).toBe('workspace-chrome');

    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="personal_layout" />
        </MemoryRouter>,
      );
    });

    const chromeSection = container.querySelector('#workspace-chrome');
    expect(chromeSection).not.toBeNull();

    await act(async () => {
      chromeSection?.querySelector<HTMLButtonElement>('[data-tab-style-option="stacked"]')?.click();
      chromeSection?.querySelector<HTMLButtonElement>('[data-ribbon-pos-option="right"]')?.click();
      chromeSection?.querySelector<HTMLButtonElement>('[data-move-dock-panel="backlinks"]')?.click();
      chromeSection?.querySelector<HTMLButtonElement>('[data-chrome-device-target="mobile"]')?.click();
    });

    await act(async () => {
      chromeSection?.querySelector<HTMLButtonElement>('[data-topbar-mode-option="compact"]')?.click();
    });
    await act(async () => {
      chromeSection?.querySelector<HTMLButtonElement>('[data-chrome-device-target="desktop"]')?.click();
    });
    await act(async () => {
      chromeSection?.querySelector<HTMLButtonElement>('[data-statusbar-pos-option="top"]')?.click();
    });

    const activeConfig = unifiedConfigEngine.getActiveConfig();
    expect(activeConfig.appearance.chrome.desktop.tab_style).toBe('stacked');
    expect(activeConfig.appearance.chrome.desktop.ribbon_position).toBe('right');
    expect(activeConfig.appearance.chrome.desktop.status_bar_position).toBe('top');
    expect(activeConfig.appearance.chrome.desktop.left_dock_panels).toContain('backlinks');
    expect(activeConfig.appearance.chrome.mobile.topbar_mode).toBe('compact');

    // Cross-route regression guard: transitioning from default route (/settings) to /editor
    // vault hydration preserves Scope A chrome edits inside UserPreferencesStore without touching .sidra/config.json.
    await act(async () => {
      await unifiedConfigEngine.hydrateVault('vault-live-1', 'Live Vault');
    });

    const postHydrate = unifiedConfigEngine.getActiveConfig();
    expect(postHydrate.appearance.chrome.desktop.tab_style).toBe('stacked');
    expect(postHydrate.appearance.chrome.desktop.ribbon_position).toBe('right');
    expect(postHydrate.appearance.chrome.desktop.status_bar_position).toBe('top');
    expect(postHydrate.appearance.chrome.desktop.left_dock_panels).toContain('backlinks');
    expect(useUserPreferencesStore.getState().preferences.appearance.chrome.desktop.tab_style).toBe('stacked');
  });

  it('switches MS Office/Excel Topbar Display Modes via Ribbon Display Options trigger and keeps distinct vcs vs canvas/explorer icons', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/editor']}>
          <div className="flex flex-col h-[500px]">
            <WorkspaceGlobalHeader />
            <IconRibbon activeTool="files" onToolSelect={vi.fn()} />
          </div>
        </MemoryRouter>,
      );
    });

    const vcsSvg = container.querySelector('[data-ribbon-item-id="vcs"] svg')?.outerHTML;
    const canvasSvg = container.querySelector('[data-ribbon-item-id="canvas"] svg')?.outerHTML;
    const explorerSvg = container.querySelector('[data-ribbon-item-id="explorer"] svg')?.outerHTML;
    expect(vcsSvg).toBeTruthy();
    expect(canvasSvg).toBeTruthy();
    expect(explorerSvg).toBeTruthy();
    expect(vcsSvg).not.toBe(canvasSvg);
    expect(canvasSvg).not.toBe(explorerSvg);
    expect(container.querySelector('[data-ribbon-item-id="mindmap"]')).toBeNull();

    const displayTrigger = container.querySelector<HTMLButtonElement>(
      '[data-testid="workspace-layout-trigger"]',
    );
    expect(displayTrigger).not.toBeNull();
    await act(async () => {
      displayTrigger!.click();
    });

    const showTabsOnlyBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-topbar-display-option="compact"]',
    );
    expect(showTabsOnlyBtn).not.toBeNull();
    await act(async () => {
      showTabsOnlyBtn!.click();
    });
    expect(unifiedConfigEngine.getActiveConfig().appearance.chrome.desktop.topbar_mode).toBe('compact');
    expect(container.querySelector('header[data-topbar-mode="compact"]')?.className).toContain('hidden');

    await act(async () => {
      displayTrigger!.click();
    });
    const autoHideBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-topbar-display-option="auto-hide"]',
    );
    expect(autoHideBtn).not.toBeNull();
    await act(async () => {
      autoHideBtn!.click();
    });
    expect(unifiedConfigEngine.getActiveConfig().appearance.chrome.desktop.topbar_mode).toBe('auto-hide');
    expect(container.querySelector('header[data-topbar-mode="auto-hide"]')?.className).toContain('opacity-0');
  });
});
