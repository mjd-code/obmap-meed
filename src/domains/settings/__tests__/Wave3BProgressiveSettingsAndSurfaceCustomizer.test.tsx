import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ReaderQuickPreferencesPopover } from "@/domains/editor/components/ReaderQuickPreferencesPopover";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/configIndex";
import { useEditorSettingsStore } from "@/domains/settings/shared/stores/useEditorSettingsStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  SETTINGS_CATALOG,
  SETTINGS_CATEGORIES,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { WorkspaceLayoutPopover } from "@/domains/workspace/components/WorkspaceLayoutPopover";
import { SidebarPanel } from "@/domains/workspace/components/WorkspaceSidebarPanel";
import { useUIStore } from "@/global/stores";

const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "user-3b", email: "scholar@sidra.app" },
  session: { access_token: "token-3b" },
  profile: {
    id: "prof-3b",
    user_id: "user-3b",
    username: "scholar3b",
    email: "scholar@sidra.app",
    display_name: "Scholar ThreeB",
    bio: "",
    is_public: true,
    avatar_url: null,
    account_status: "approved",
    preferences: {},
    email_verified: true,
    created_at: "",
    updated_at: "",
  },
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

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Wave 3B (v0.3.3): Progressive SettingsHub (Essentials 5 vs Advanced 5), Scope Badges & Customize-This-Surface", () => {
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
    unifiedConfigEngine.resetForTesting();
    useThemeStore.getState().resetTheme();
    useSettingsHubStore.getState().reset();
    useUIStore.getState().reset();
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

  it("AC-1: renders 14 Essentials items by default and reveals 2 Advanced items (16 total) with zero duplicates on toggle", async () => {
    expect(SETTINGS_CATEGORIES.map((c) => [c.id, c.count])).toEqual([
      ["setup", 1],
      ["personal", 8],
      ["vault", 7],
    ]);
    expect(useUserPreferencesStore.getState().preferences.settingsTier).toBe("essentials");

    await act(async () => {
      root.render(
        <MemoryRouter>
          <div className="flex h-[600px]">
            <div className="flex-1 min-w-0">
              <SettingsHub mode="workspace_tab" active="personal_profile" />
            </div>
            <SidebarPanel side="right" activeTool="settings" onClose={vi.fn()} />
          </div>
        </MemoryRouter>,
      );
    });

    const hub = container.querySelector('[data-settings-mode="workspace_tab"]');
    expect(hub?.getAttribute("data-settings-tier")).toBe("essentials");
    expect(container.querySelectorAll("button[data-nav-sub-id]")).toHaveLength(14);
    expect(container.querySelector('button[data-nav-sub-id="personal_advanced"]')).toBeNull();
    expect(container.querySelector('button[data-nav-sub-id="vault_advanced"]')).toBeNull();

    const toggle = container.querySelector<HTMLButtonElement>('[data-testid="settings-tier-toggle"]');
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");

    await act(async () => {
      toggle!.click();
    });

    expect(useUserPreferencesStore.getState().preferences.settingsTier).toBe("advanced");
    expect(hub?.getAttribute("data-settings-tier")).toBe("advanced");
    expect(container.querySelectorAll("button[data-nav-sub-id]")).toHaveLength(16);
    expect(container.querySelector('button[data-nav-sub-id="personal_advanced"]')).not.toBeNull();
    expect(container.querySelector('button[data-nav-sub-id="vault_advanced"]')).not.toBeNull();
  });

  it("AC-2: searching advanced #raw-json-editor auto-reveals Advanced tier and syncs Dual Navigator without inline rail", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <div className="flex h-[600px]">
            <div className="flex-1 min-w-0">
              <SettingsHub mode="workspace_tab" active="personal_profile" />
            </div>
            <SidebarPanel side="right" activeTool="settings" onClose={vi.fn()} />
          </div>
        </MemoryRouter>,
      );
    });

    expect(useUserPreferencesStore.getState().preferences.settingsTier).toBe("essentials");
    const searchInput = container.querySelector<HTMLInputElement>('[data-settings-tier-view] input[type="text"]');
    expect(searchInput).not.toBeNull();

    await act(async () => {
      setInputValue(searchInput!, "#raw-json-editor");
    });

    expect(useUserPreferencesStore.getState().preferences.settingsTier).toBe("advanced");
    expect(container.querySelector('[data-testid="settings-search-advanced-revealed"]')).not.toBeNull();

    const jsonHit = container.querySelector<HTMLButtonElement>('button[data-nav-sub-id="vault_advanced"]');
    expect(jsonHit).not.toBeNull();
    await act(async () => {
      jsonHit!.click();
    });

    expect(useSettingsHubStore.getState().selection.subSettingId).toBe("vault_advanced");
    expect(container.querySelector('[data-settings-mode="workspace_tab"] aside')).toBeNull();
  });

  it("AC-3 & AC-4: displays explicit Personal vs Vault scope badges with HelpHint and zero fake API Keys", async () => {
    // AC-4 check across catalog
    const allIdsAndSymbols = SETTINGS_CATALOG.flatMap((sub) => [
      sub.id,
      ...sub.sections.map((s) => s.id),
    ]);
    expect(allIdsAndSymbols.some((id) => /api[-_]?key|personal[-_]?access[-_]?token|\bpat\b/i.test(id))).toBe(false);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <div className="flex h-[600px]">
            <div className="flex-1 min-w-0">
              <SettingsHub mode="workspace_tab" active="personal_profile" />
            </div>
            <SidebarPanel side="right" activeTool="settings" onClose={vi.fn()} />
          </div>
        </MemoryRouter>,
      );
    });

    const scopeBadge = container.querySelector('[data-testid="settings-active-scope-badge"]');
    expect(scopeBadge?.getAttribute("data-settings-scope")).toBe("personal");
    expect(scopeBadge?.textContent).toContain("Personal");

    const banner = container.querySelector('[data-testid="settings-scope-banner"]');
    expect(banner?.getAttribute("data-settings-scope")).toBe("personal");
    const helpBtn = banner?.querySelector<HTMLButtonElement>('[data-testid="help-hint-config-scope"]');
    expect(helpBtn).not.toBeNull();
    await act(async () => {
      helpBtn!.click();
    });
    expect(document.body.querySelector('[data-testid="help-hint-content-config-scope"]')).not.toBeNull();

    // Switch to Mode & Templates (Vault / Scope B)
    const presetNav = container.querySelector<HTMLButtonElement>('button[data-nav-sub-id="vault_mode_templates"]');
    expect(presetNav).not.toBeNull();
    await act(async () => {
      presetNav!.click();
    });

    expect(scopeBadge?.getAttribute("data-settings-scope")).toBe("vault");
    expect(scopeBadge?.textContent).toContain("Vault");
    expect(scopeBadge?.textContent).not.toContain("This Vault");
    expect(banner?.getAttribute("data-settings-scope")).toBe("vault");
  });

  it("AC-5: applies Minimal/Balanced/Pro chrome presets and auto-switches Interface Profile to Custom on in-place Customize this surface edits", async () => {
    await act(async () => {
      useUserPreferencesStore.getState().setInterfaceProfile("minimal");
    });

    let config = unifiedConfigEngine.getActiveConfig();
    expect(config.appearance.layout.density).toBe("spacious");
    expect(config.appearance.chrome.desktop.topbar_mode).toBe("compact");
    expect(config.appearance.chrome.desktop.ribbon_position).toBe("hidden");
    expect(config.appearance.chrome.desktop.status_bar_position).toBe("hidden");
    expect(useEditorSettingsStore.getState().toolbar.showToolbar).toBe(false);

    await act(async () => {
      useUserPreferencesStore.getState().setInterfaceProfile("pro");
    });
    config = unifiedConfigEngine.getActiveConfig();
    expect(config.appearance.layout.density).toBe("compact");
    expect(config.appearance.chrome.desktop.topbar_mode).toBe("full");
    expect(config.appearance.chrome.desktop.ribbon_position).toBe("left");
    expect(config.appearance.chrome.desktop.status_bar_position).toBe("bottom");
    expect(useEditorSettingsStore.getState().toolbar.showToolbar).toBe(true);

    // Mount all three in-place customizers (Topbar, StatusBar, Editor)
    await act(async () => {
      root.render(
        <MemoryRouter>
          <div className="flex items-center gap-2">
            <WorkspaceLayoutPopover />
            <ReaderQuickPreferencesPopover />
          </div>
        </MemoryRouter>,
      );
    });

    // 1. Topbar in-place toggle -> auto-switches Interface Profile to 'custom'
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="workspace-layout-trigger"]')?.click();
    });
    const toggleRibbon = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="layout-toggle-ribbon"]',
    );
    expect(toggleRibbon).not.toBeNull();
    await act(async () => {
      toggleRibbon!.click();
    });
    expect(useSidraConfigStore.getState().config.appearance.chrome.desktop.ribbon_position).toBe("hidden");
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("custom");
    expect(document.documentElement.dataset.interfaceProfile).toBe("custom");

    // Reset to Balanced from popover button
    const resetTopbar = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="layout-reset-balanced"]',
    );
    expect(resetTopbar).not.toBeNull();
    await act(async () => {
      resetTopbar!.click();
    });
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("balanced");
    expect(useSidraConfigStore.getState().config.appearance.chrome.desktop.ribbon_position).toBe("left");

    // 2. StatusBar in-place widget toggle -> auto-switches to 'custom'
    await act(async () => {
      if (!document.body.querySelector('[data-testid="layout-statusbar-widget-save-status"]')) {
        container.querySelector<HTMLButtonElement>('[data-testid="workspace-layout-trigger"]')?.click();
      }
    });
    const widgetBtn = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="layout-statusbar-widget-save-status"]',
    );
    expect(widgetBtn).not.toBeNull();
    await act(async () => {
      widgetBtn!.click();
    });
    expect(useSidraConfigStore.getState().config.appearance.chrome.desktop.status_bar_hidden).toContain(
      "save-status",
    );
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("custom");

    // Reset to balanced, then customize Editor surface in-place -> auto-switches to 'custom'
    await act(async () => {
      useUserPreferencesStore.getState().setInterfaceProfile("balanced");
    });
    expect(useEditorSettingsStore.getState().toolbar.showToolbar).toBe(true);

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="reader-quick-prefs-trigger"]')?.click();
    });
    const editorToolbarToggle = document.body.querySelector<HTMLButtonElement>(
      '[data-testid="editor-surface-toggle-toolbar"]',
    );
    expect(editorToolbarToggle).not.toBeNull();
    await act(async () => {
      editorToolbarToggle!.click();
    });

    expect(useEditorSettingsStore.getState().toolbar.showToolbar).toBe(false);
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("custom");
    expect(document.documentElement.dataset.interfaceProfile).toBe("custom");
  });
});
