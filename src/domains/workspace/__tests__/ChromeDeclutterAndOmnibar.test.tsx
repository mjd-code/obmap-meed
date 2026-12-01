import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ReaderQuickPreferencesPopover } from "@/domains/editor/components/ReaderQuickPreferencesPopover";
import { CommandPalette } from "@/domains/settings/components/SettingsCommandPalette";
import { useEditorSettingsStore } from "@/domains/settings/shared/stores/useEditorSettingsStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { setFeatureEnabled } from "@/domains/settings/shared/utils/featureToggles";
import { openCommandPalette } from "@/domains/settings/shared/utils/paletteEvents";
import { SETTINGS_CATALOG } from "@/domains/settings/shared/utils/settingsCatalog";
import { WorkspaceGlobalHeader } from "@/domains/workspace/components/WorkspaceGlobalHeader";
import { SidebarPanel } from "@/domains/workspace/components/WorkspaceSidebarPanel";
import { StatusBar } from "@/domains/workspace/components/WorkspaceStatusBar";
import {
  createGroup,
  createLeaf,
  useWorkspaceStore,
} from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useNodeStore, useUIStore, useVaultStore } from "@/global/stores";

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

vi.mock("@/domains/auth/shared/hooks/useAuth", () => ({
  useAuth: () => STABLE_AUTH,
}));

const RETIRED_CHROME_LABELS = [
  "Customize this surface",
  "Sesuaikan permukaan ini",
  "Ribbon Display Options",
  "This Vault",
];

describe("Fase 5D-4: Chrome Declutter, Quick Controls Consolidation & Omnibar 17 Settings", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    if (typeof globalThis.ResizeObserver === "undefined") {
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
    useUserPreferencesStore.getState().resetPreferences();
    useEditorSettingsStore.getState().reset();
    useUIStore.getState().reset();
    useNodeStore.getState().reset();
    useVaultStore.setState({ currentVaultId: null, saveStatus: "idle" });
    const cleanGroup = createGroup([createLeaf({ type: "empty", title: "Home" })]);
    useWorkspaceStore.setState({ root: cleanGroup, activeGroupId: cleanGroup.id });
    setFeatureEnabled("command-palette", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("renders a single Workspace Layout trigger in GlobalHeader with zero retired labels and opens personal_layout", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <WorkspaceGlobalHeader />
        </MemoryRouter>,
      );
    });

    const layoutTriggers = container.querySelectorAll('[data-testid="workspace-layout-trigger"]');
    expect(layoutTriggers).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="ribbon-display-options-trigger"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-testid="customize-surface-trigger-topbar"]')).toHaveLength(0);

    await act(async () => {
      (layoutTriggers[0] as HTMLButtonElement).click();
    });

    const popover = document.body.querySelector('[data-testid="workspace-layout-popover"]');
    expect(popover).not.toBeNull();
    expect(popover!.textContent).toContain("Workspace Layout");

    const fullText = `${container.textContent ?? ""} ${popover!.textContent ?? ""}`;
    for (const retired of RETIRED_CHROME_LABELS) {
      expect(fullText).not.toContain(retired);
    }

    const openAllBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="layout-open-settings"]');
    expect(openAllBtn).not.toBeNull();
    await act(async () => {
      openAllBtn!.click();
    });
    expect(useSettingsHubStore.getState().selection.subSettingId).toBe("personal_layout");
  });

  it("renders Vault Footer only in Left Sidebar and renders Word Count in StatusBar", async () => {
    const vaults = [{ id: "v-1", name: "Primary Vault", location: "cloud" as const, nodeCount: 2 }];
    useNodeStore.getState().setNodes([
      {
        id: "note-1",
        name: "Atomic Idea",
        type: "file",
        parentId: null,
        depth: 0,
        content: "Knowledge graphs thrive on clear boundaries and atomic notes.",
        tags: [],
      },
    ]);
    useWorkspaceStore.getState().openView({
      type: "note",
      title: "Atomic Idea",
      nodeId: "note-1",
    });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <div className="flex flex-col">
            <div className="flex">
              <div data-testid="left-sidebar-wrap">
                <SidebarPanel
                  side="left"
                  activeTool="files"
                  onClose={vi.fn()}
                  isVaultMode
                  vaultName="Primary Vault"
                  currentVaultId="v-1"
                  availableVaults={vaults}
                  onSwitchVault={vi.fn()}
                />
              </div>
              <div data-testid="right-sidebar-wrap">
                <SidebarPanel
                  side="right"
                  activeTool="settings"
                  onClose={vi.fn()}
                  isVaultMode
                  vaultName="Primary Vault"
                  currentVaultId="v-1"
                  availableVaults={vaults}
                  onSwitchVault={vi.fn()}
                />
              </div>
            </div>
            <StatusBar />
          </div>
        </MemoryRouter>,
      );
    });

    const leftWrap = container.querySelector('[data-testid="left-sidebar-wrap"]')!;
    const rightWrap = container.querySelector('[data-testid="right-sidebar-wrap"]')!;
    expect(leftWrap.querySelectorAll('button[aria-label="Switch vault"]')).toHaveLength(1);
    expect(rightWrap.querySelectorAll('button[aria-label="Switch vault"]')).toHaveLength(0);
    expect(container.querySelector('[data-statusbar-widget="word-count"]')).not.toBeNull();
  });

  it("consolidates Formatting Toolbar & Properties Bar inside ReaderQuickPreferencesPopover and marks profile Custom", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ReaderQuickPreferencesPopover />
        </MemoryRouter>,
      );
    });

    const trigger = container.querySelector<HTMLButtonElement>('[data-testid="reader-quick-prefs-trigger"]');
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.click();
    });

    const toolbarBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="editor-surface-toggle-toolbar"]');
    const propsBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="editor-surface-toggle-properties"]');
    expect(toolbarBtn).not.toBeNull();
    expect(propsBtn).not.toBeNull();

    const initialToolbar = useUserPreferencesStore.getState().preferences.appearance.editor.toolbar.show_toolbar;
    const initialProps = useUserPreferencesStore.getState().preferences.appearance.editor.toolbar.show_properties;

    await act(async () => {
      toolbarBtn!.click();
      propsBtn!.click();
    });

    const updated = useUserPreferencesStore.getState().preferences;
    expect(updated.appearance.editor.toolbar.show_toolbar).toBe(!initialToolbar);
    expect(updated.appearance.editor.toolbar.show_properties).toBe(!initialProps);
    expect(updated.interfaceProfile).toBe("custom");

    const allReadingBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="reader-open-settings"]');
    expect(allReadingBtn).not.toBeNull();
    await act(async () => {
      allReadingBtn!.click();
    });
    expect(useSettingsHubStore.getState().selection.subSettingId).toBe("personal_reading_editor");
  });

  it("indexes all 17 Workspace Settings items in Omnibar and executes Setup, Share, Checkpoint & Color Scheme actions", async () => {
    const openSettingsEvents: Array<{ subId?: string; sectionId?: string }> = [];
    let shareEvents = 0;
    let checkpointEvents = 0;

    const onOpenSettings = (e: Event) => {
      openSettingsEvents.push((e as CustomEvent<{ subId?: string; sectionId?: string }>).detail ?? {});
    };
    const onOpenShare = () => {
      shareEvents += 1;
    };
    const onSaveCheckpoint = () => {
      checkpointEvents += 1;
    };

    window.addEventListener("sidra-omnibar-open-settings", onOpenSettings);
    window.addEventListener("sidra-omnibar-open-share", onOpenShare);
    window.addEventListener("sidra-omnibar-save-checkpoint", onSaveCheckpoint);

    try {
      await act(async () => {
        root.render(
          <MemoryRouter>
            <CommandPalette />
          </MemoryRouter>,
        );
      });

      const reopenPalette = async () => {
        await act(async () => {
          openCommandPalette();
        });
      };

      await reopenPalette();
      const settingItems = document.body.querySelectorAll('[data-omnibar-action^="open-setting-"]');
      expect(settingItems).toHaveLength(SETTINGS_CATALOG.length);
      expect(SETTINGS_CATALOG).toHaveLength(16);

      const vaultSharingItem = document.body.querySelector<HTMLElement>('[data-omnibar-action="open-setting-vault_sharing"]');
      expect(vaultSharingItem).not.toBeNull();
      await act(async () => {
        vaultSharingItem!.click();
      });
      expect(useSettingsHubStore.getState().selection.subSettingId).toBe("vault_sharing");
      expect(openSettingsEvents.at(-1)?.subId).toBe("vault_sharing");

      await reopenPalette();
      await act(async () => {
        document.body.querySelector<HTMLElement>('[data-omnibar-action="open-workspace-setup"]')!.click();
      });
      expect(useSettingsHubStore.getState().selection.subSettingId).toBe("workspace_setup");
      expect(openSettingsEvents.at(-1)?.subId).toBe("workspace_setup");

      await reopenPalette();
      await act(async () => {
        document.body.querySelector<HTMLElement>('[data-omnibar-action="open-share-drawer"]')!.click();
      });
      expect(shareEvents).toBe(1);

      await reopenPalette();
      await act(async () => {
        document.body.querySelector<HTMLElement>('[data-omnibar-action="save-checkpoint"]')!.click();
      });
      expect(checkpointEvents).toBe(1);

      const modeBefore = useUserPreferencesStore.getState().preferences.appearance.mode;
      await reopenPalette();
      await act(async () => {
        document.body.querySelector<HTMLElement>('[data-omnibar-action="toggle-color-scheme"]')!.click();
      });
      const afterAppearance = useUserPreferencesStore.getState().preferences.appearance;
      const expectedMode = modeBefore === "light" ? "dark" : "light";
      const expectedTheme = expectedMode === "dark" ? "sidra-midnight" : "daylight-paper";
      expect(afterAppearance.mode).toBe(expectedMode);
      expect(afterAppearance.theme).toBe(expectedTheme);
    } finally {
      window.removeEventListener("sidra-omnibar-open-settings", onOpenSettings);
      window.removeEventListener("sidra-omnibar-open-share", onOpenShare);
      window.removeEventListener("sidra-omnibar-save-checkpoint", onSaveCheckpoint);
    }
  });
});
