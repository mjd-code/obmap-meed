import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import { WorkspaceSettingsNav } from "@/domains/workspace/components/WorkspaceSettingsNav";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/configIndex";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  getCategoryCounts,
  LEGACY_ANCHOR_ALIASES,
  LEGACY_SUBSETTING_ALIASES,
  resolveRouteToSettingsSelection,
  resolveSettingsSelection,
  SETTINGS_CATALOG,
  SETTINGS_CATEGORIES,
} from "@/domains/settings/shared/utils/settingsCatalog";
import {
  combinedConfigBackupFileName,
  importPersonalPreferencesJson,
  importVaultManifestJson,
  personalPreferencesExportFileName,
  resetActiveVaultManifestOnly,
  resetPersonalPreferencesOnly,
  serializeCombinedConfigBackup,
  serializePersonalPreferencesExport,
  vaultManifestExportFileName,
} from "@/domains/settings/shared/utils/configPortabilityService";
import { useUIStore } from "@/global/stores";

const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "user-5d2", email: "architect@sidra.app" },
  session: { access_token: "token-5d2" },
  profile: {
    id: "prof-5d2",
    user_id: "user-5d2",
    username: "architect5d2",
    email: "architect@sidra.app",
    display_name: "Architect 5D2",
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
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Fase 5D-2: Workspace Settings IA (Setup 1 · Personal 8 · Vault 8), Legacy Aliases & Scope A/B Symmetry", () => {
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

  it("enforces exact 3-category taxonomy Setup (1) · Personal (8) · Vault (7) = 16 items, 48 unique sections, & zero duplicate nav items", async () => {
    expect(SETTINGS_CATEGORIES.map((c) => [c.id, c.count])).toEqual([
      ["setup", 1],
      ["personal", 8],
      ["vault", 7],
    ]);
    expect(getCategoryCounts()).toEqual({ setup: 1, personal: 8, vault: 7 });
    expect(SETTINGS_CATALOG).toHaveLength(16);

    const sectionIds = SETTINGS_CATALOG.flatMap((item) => item.sections.map((s) => s.id));
    expect(sectionIds).toHaveLength(48);
    expect(new Set(sectionIds).size).toBe(48);

    await act(async () => {
      root.render(
        <WorkspaceSettingsNav
          settingsSearch=""
          onSettingsSearchChange={vi.fn()}
          catalogSelection={{ categoryId: "personal", subSettingId: "personal_profile", sectionId: "identity-profile" }}
          onSelectCatalogItem={vi.fn()}
        />,
      );
    });

    const essentialsIds = Array.from(container.querySelectorAll("button[data-nav-sub-id]")).map((el) =>
      el.getAttribute("data-nav-sub-id"),
    );
    expect(essentialsIds).toHaveLength(14);
    expect(new Set(essentialsIds).size).toBe(14);

    const toggle = container.querySelector<HTMLButtonElement>('[data-testid="settings-tier-toggle"]');
    expect(toggle).not.toBeNull();
    await act(async () => {
      toggle!.click();
    });

    const advancedIds = Array.from(container.querySelectorAll("button[data-nav-sub-id]")).map((el) =>
      el.getAttribute("data-nav-sub-id"),
    );
    expect(advancedIds).toHaveLength(16);
    expect(new Set(advancedIds).size).toBe(16);
    expect(container.textContent).not.toContain("This Vault");
    expect(container.textContent).not.toContain("Vault Ini");
    expect(container.textContent).not.toContain("Settings Hub");
  });

  it("resolves 100% of LEGACY_SUBSETTING_ALIASES, LEGACY_ANCHOR_ALIASES & legacy URL routes to canonical targets", () => {
    for (const [legacySub, target] of Object.entries(LEGACY_SUBSETTING_ALIASES)) {
      const sel = resolveSettingsSelection(legacySub);
      expect(sel.subSettingId).toBe(target.subId);
      if (target.sectionId) {
        expect(sel.sectionId).toBe(target.sectionId);
      }
    }

    for (const [legacyAnchor, target] of Object.entries(LEGACY_ANCHOR_ALIASES)) {
      const sel = resolveSettingsSelection(`#${legacyAnchor}`);
      expect(sel.subSettingId).toBe(target.subId);
      expect(sel.sectionId).toBe(target.sectionId);
    }

    expect(resolveRouteToSettingsSelection("account", "account_profile").subSettingId).toBe("personal_profile");
    expect(resolveRouteToSettingsSelection("workspace", "workspace_appearance").subSettingId).toBe("personal_appearance");
    expect(resolveRouteToSettingsSelection("workspace", "workspace_editor_hotkeys").subSettingId).toBe("personal_reading_editor");
    expect(resolveRouteToSettingsSelection("workspace", "workspace_config_json").subSettingId).toBe("vault_advanced");
    expect(resolveRouteToSettingsSelection("vault", "vault_publish").subSettingId).toBe("vault_sharing");
    expect(resolveRouteToSettingsSelection("vault", "vault_vcs_history").subSettingId).toBe("vault_versions");
    expect(resolveRouteToSettingsSelection("setup").subSettingId).toBe("workspace_setup");
  });

  it("mounts symmetric PortableJsonConfigEditor on personal_advanced (Scope A) with Visual/Raw/Diff views, validation, & zero retired copy", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="personal_advanced" />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).not.toContain("This Vault");
    expect(container.textContent).not.toContain("Settings Hub");

    const editor = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="Raw Personal Preferences JSON Editor"]',
    );
    expect(editor).not.toBeNull();

    // Switch to Visual Form and Diff tabs
    const visualBtn = container.querySelector<HTMLButtonElement>('[data-testid="config-view-visual-personal"]');
    const diffBtn = container.querySelector<HTMLButtonElement>('[data-testid="config-view-diff-personal"]');
    const rawBtn = container.querySelector<HTMLButtonElement>('[data-testid="config-view-raw-personal"]');
    expect(visualBtn).not.toBeNull();
    expect(diffBtn).not.toBeNull();
    expect(rawBtn).not.toBeNull();

    await act(async () => {
      visualBtn!.click();
    });
    expect(container.querySelector('[data-testid="visual-config-blocks-personal"]')).not.toBeNull();

    await act(async () => {
      diffBtn!.click();
    });
    expect(container.querySelector('[data-testid="diff-config-preview-personal"]')).not.toBeNull();

    await act(async () => {
      rawBtn!.click();
    });

    // Reject invalid JSON
    await act(async () => {
      setTextareaValue(editor!, "{ invalid json");
    });
    expect(container.querySelector('[role="alert"]')).not.toBeNull();

    // Reject invalid locale field
    const nextPrefs = structuredClone(useUserPreferencesStore.getState().preferences) as unknown as Record<string, unknown>;
    nextPrefs.locale = "fr";
    await act(async () => {
      setTextareaValue(editor!, JSON.stringify(nextPrefs, null, 2));
    });
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("isolates Scope A export/import/reset from Scope B export/import/reset cleanly", async () => {
    expect(personalPreferencesExportFileName()).toBe("sidra-preferences.v4.json");
    expect(vaultManifestExportFileName("Biology 101")).toBe("biology-101.sidra-config.v4.json");
    expect(combinedConfigBackupFileName()).toMatch(/^sidra-config-\d{4}-\d{2}-\d{2}\.json$/);

    // Customize Scope A + Scope B distinctly
    useUserPreferencesStore.getState().patchAppearance({ theme: "nord-scholar" });
    const seedVault = structuredClone(useSidraConfigStore.getState().manifest);
    seedVault.canvas_defaults.solver = "timeline";
    const seedRes = await importVaultManifestJson(JSON.stringify(seedVault, null, 2));
    expect(seedRes.ok).toBe(true);

    const exportedPersonal = serializePersonalPreferencesExport();
    const exportedCombined = serializeCombinedConfigBackup();
    const combinedObj = JSON.parse(exportedCombined) as {
      schema?: string;
      userPreferences?: unknown;
      vaultManifest?: unknown;
    };
    expect(combinedObj.schema).toBe("sidra-config-export-v4");
    expect(combinedObj.userPreferences).toBeTruthy();
    expect(combinedObj.vaultManifest).toBeTruthy();

    // Reset Personal ONLY -> Scope B solver MUST remain 'timeline'
    resetPersonalPreferencesOnly();
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).not.toBe("nord-scholar");
    expect(useSidraConfigStore.getState().manifest.canvas_defaults.solver).toBe("timeline");

    // Re-import Personal export -> restores Scope A theme without clobbering Scope B
    const personalRes = importPersonalPreferencesJson(exportedPersonal);
    expect(personalRes.ok).toBe(true);
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
    expect(useSidraConfigStore.getState().manifest.canvas_defaults.solver).toBe("timeline");

    // Import Vault Manifest cleanly & reset Active Vault ONLY -> Scope A MUST remain 'nord-scholar'
    const modifiedVault = structuredClone(useSidraConfigStore.getState().manifest);
    modifiedVault.canvas_defaults.solver = "fishbone";
    const vaultRes = await importVaultManifestJson(JSON.stringify(modifiedVault, null, 2));
    expect(vaultRes.ok).toBe(true);
    expect(useSidraConfigStore.getState().manifest.canvas_defaults.solver).toBe("fishbone");

    await resetActiveVaultManifestOnly();
    expect(useSidraConfigStore.getState().manifest.canvas_defaults.solver).not.toBe("fishbone");
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
  });
});
