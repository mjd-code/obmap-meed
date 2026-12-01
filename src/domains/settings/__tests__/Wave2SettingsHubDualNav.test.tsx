import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import { loadVaultSidraConfigFromLocal } from "@/domains/settings/shared/api/VaultConfigFile";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  SETTINGS_CATALOG,
  SETTINGS_CATEGORIES,
  searchSettingsCatalog,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { SidebarPanel } from "@/domains/workspace/components/WorkspaceSidebarPanel";
import { useUIStore } from "@/global/stores";
import SettingsPage from "@/pages/SettingsPage";

const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "user-1", email: "aras@sidra.app" },
  session: { access_token: "token" },
  profile: {
    id: "prof-1",
    user_id: "user-1",
    username: "aras",
    email: "aras@sidra.app",
    display_name: "Aras Wicaksono",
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

function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Stage 02 Wave 2: Unified Adaptive SettingsHub Dual Navigator", () => {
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
    useUserPreferencesStore.getState().resetPreferences();
    useThemeStore.getState().resetTheme();
    useSettingsHubStore.getState().reset();
    useSidraConfigStore.getState().resetStore();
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

  it("AC-1: orders categories Setup -> Personal -> Vault (1/8/7 = 16) and searches #symbol outlines", () => {
    expect(SETTINGS_CATEGORIES.map((c) => [c.id, c.count])).toEqual([
      ["setup", 1],
      ["personal", 8],
      ["vault", 7],
    ]);
    expect(SETTINGS_CATALOG).toHaveLength(16);

    const hits = searchSettingsCatalog("#impact-preview");
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0]?.sub.id).toBe("vault_mode_templates");
    expect(hits[0]?.matchedSection?.id).toBe("impact-preview");

    const editorHits = searchSettingsCatalog("#editor-typography-typing");
    expect(editorHits[0]?.sub.id).toBe("personal_reading_editor");
  });

  it("AC-2: syncs Interactive Breadcrumb Outline and Right Sidebar 1:1 with zero inline nav rail", async () => {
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

    const hubRoot = container.querySelector('[data-settings-mode="workspace_tab"]');
    expect(hubRoot).not.toBeNull();
    expect(hubRoot?.querySelector("aside")).toBeNull();
    const breadcrumbHeader = hubRoot?.querySelector("header");
    expect(breadcrumbHeader?.querySelector("h1")).toBeNull();
    expect(breadcrumbHeader?.querySelectorAll("nav button svg.lucide-chevron-down")).toHaveLength(0);
    expect(hubRoot?.querySelector('[role="tablist"]')).toBeNull();

    // Open Breadcrumb Category Dropdown and switch to Vault -> Vault Overview
    const catBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Pilih Kategori Settings"]');
    expect(catBtn?.textContent).toContain("Personal");
    await act(async () => {
      catBtn!.click();
    });

    const vaultOption = Array.from(document.body.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("3. Vault"),
    );
    expect(vaultOption).toBeDefined();
    await act(async () => {
      vaultOption!.click();
    });

    expect(useSettingsHubStore.getState().selection.subSettingId).toBe("vault_overview");
    const overviewSidebarItem = container.querySelector<HTMLButtonElement>(
      'button[data-nav-sub-id="vault_overview"]',
    );
    expect(overviewSidebarItem?.className).toContain("bg-sidebar-accent");

    // Expand Progressive Advanced Settings in Right Sidebar, click Sharing & Publishing, and verify Breadcrumb updates 1:1
    const tierToggle = container.querySelector<HTMLButtonElement>('[data-testid="settings-tier-toggle"]');
    expect(tierToggle).not.toBeNull();
    await act(async () => {
      tierToggle!.click();
    });
    expect(useUserPreferencesStore.getState().preferences.settingsTier).toBe("advanced");

    const vaultPublishItem = container.querySelector<HTMLButtonElement>(
      'button[data-nav-sub-id="vault_sharing"]',
    );
    expect(vaultPublishItem).not.toBeNull();
    await act(async () => {
      vaultPublishItem!.click();
    });

    const subBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Pilih Sub-Setting"]');
    expect(subBtn?.textContent).toContain("Share & Publish");
    expect(useSettingsHubStore.getState().selection.categoryId).toBe("vault");
  });

  it("AC-3: renders Preset Impact Diff Preview, applies Core Studio to Scope B manifest & preserves Scope A theme", async () => {
    useUserPreferencesStore.getState().patchAppearance({ theme: "nord-scholar" });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="vault_mode_templates" />
        </MemoryRouter>,
      );
    });

    const studioCard = container.querySelector('[data-workspace-preset-id="core-studio"]');
    expect(studioCard).not.toBeNull();
    const stageBtn = studioCard!.querySelector<HTMLButtonElement>("button:last-child");
    await act(async () => {
      stageBtn!.click();
    });

    const impactSection = container.querySelector("#impact-preview");
    expect(impactSection?.textContent).toContain("mode.primary_mode");
    expect(impactSection?.textContent).toContain("longform-essay");

    const confirmBtn = Array.from(impactSection!.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Konfirmasi Terapkan"),
    );
    expect(confirmBtn).toBeDefined();
    await act(async () => {
      confirmBtn!.click();
    });

    const saved = loadVaultSidraConfigFromLocal("local-default", "Sidra Vault");
    expect(saved.mode.primary_mode).toBe("studio");
    expect(saved.mode.starter_id).toBe("core-studio");
    expect(saved.canvas_defaults.solver).toBe("timeline");
    expect(useThemeStore.getState().appearance.presetId).toBe("nord-scholar");
    expect(document.documentElement.getAttribute("data-theme")).toBe("nord-scholar");
  });

  it("AC-4: validates raw .sidra/config.json Schema v4 edits in real time, rejects Scope A keys & syncs valid updates live", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="vault_advanced" />
        </MemoryRouter>,
      );
    });

    const editor = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="Raw .sidra/config.json Editor"]',
    );
    expect(editor).not.toBeNull();

    // 1. Malformed JSON should fail validation & disable Apply button
    await act(async () => {
      setTextareaValue(editor!, '{\n  "meta": }\n');
    });

    const alertBox = container.querySelector('[role="alert"]');
    expect(alertBox).not.toBeNull();
    const applyBtnDisabled = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Terapkan ke Vault"),
    );
    expect(applyBtnDisabled?.disabled).toBe(true);

    // 2. Scope A key leaked into Vault Manifest v4 must be rejected cleanly
    const withLeakedScopeA = {
      ...(structuredClone(useSidraConfigStore.getState().manifest) as unknown as Record<string, unknown>),
      appearance: { theme: "daylight-paper" },
    };
    await act(async () => {
      setTextareaValue(editor!, JSON.stringify(withLeakedScopeA, null, 2));
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("appearance");
    expect(applyBtnDisabled?.disabled).toBe(true);

    // 3. Valid v4 manifest edit updates Scope B manifest & live stores cleanly
    const updatedManifest = structuredClone(useSidraConfigStore.getState().manifest);
    updatedManifest.schema.default_template = "argument-claim";
    updatedManifest.canvas_defaults.solver = "fishbone";

    await act(async () => {
      setTextareaValue(editor!, JSON.stringify(updatedManifest, null, 2));
    });

    const applyBtnEnabled = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Terapkan ke Vault"),
    );
    expect(applyBtnEnabled?.disabled).toBe(false);
    await act(async () => {
      applyBtnEnabled!.click();
    });

    expect(useSidraConfigStore.getState().manifest.schema.default_template).toBe("argument-claim");
    expect(useSidraConfigStore.getState().manifest.canvas_defaults.solver).toBe("fishbone");
  });

  it("resolves /settings/:category/:section legacy routes directly inside full_page SettingsPage host", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/settings/workspace/workspace_config_json"]}>
          <Routes>
            <Route path="/settings/:category/:section" element={<SettingsPage />} />
          </Routes>
        </MemoryRouter>,
      );
    });

    const subBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Pilih Sub-Setting"]');
    expect(subBtn?.textContent).toContain("Vault Config & Extensions");
    expect(container.textContent).toContain("Full Page");
  });

  it("mounts personal_reading_editor with editor options and personal_keyboard with #custom-hotkeys", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="personal_reading_editor" />
        </MemoryRouter>,
      );
    });

    expect(container.querySelector("#editor-typography-typing")).not.toBeNull();

    await act(async () => {
      useSettingsHubStore.getState().selectSettings("personal_keyboard");
    });

    expect(container.querySelector("#custom-hotkeys")).not.toBeNull();
  });
});
