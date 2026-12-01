import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import { WorkspaceSetupView } from "@/domains/settings/components/WorkspaceSetupView";
import { FirstVaultSetupFlow } from "@/domains/settings/components/FirstVaultSetupFlow";
import { VaultSettings } from "@/domains/settings/components/SettingsVaultSection";
import { unifiedConfigEngine } from "@/domains/settings/shared/api/configIndex";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useSidraConfigStore } from "@/domains/settings/shared/stores/useSidraConfigStore";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useGraphStore } from "@/domains/graph/shared/stores/useGraphStore";
import { globalGraphInteractionStore } from "@/domains/graph/shared/stores/useGraphInteractionStore";
import { getVaultManager } from "@/domains/vault/shared/api/VaultManagerSingleton";
import { useUIStore } from "@/global/stores";

const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "user-5d3", email: "designer@sidra.app" },
  session: { access_token: "token-5d3" },
  profile: {
    id: "prof-5d3",
    user_id: "user-5d3",
    username: "designer5d3",
    email: "designer@sidra.app",
    display_name: "Designer 5D3",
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

vi.mock("@/global/api/supabaseClient", () => {
  const emptyChain = {
    select: () => emptyChain,
    eq: async () => ({ data: [], error: null }),
  };
  return {
    supabase: {
      from: () => emptyChain,
    },
  };
});

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Fase 5D-3: Opt-In Workspace Setup, 4-Surface Preview, Vault Overview Portfolio & Modernized Panels", () => {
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
    useGraphStore.getState().resetConfig();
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

  it("WorkspaceSetupView isolates drafts before Apply, updates 4 live surfaces, applies Scope A + B atomically, and supports 1-click Undo", async () => {
    const initialMode = useSidraConfigStore.getState().manifest.mode.primary_mode;
    const initialTheme = useUserPreferencesStore.getState().preferences.appearance.theme;

    await act(async () => {
      root.render(
        <MemoryRouter>
          <WorkspaceSetupView mode="settings_embedded" />
        </MemoryRouter>,
      );
    });

    // Step 1: Select Studio mode inside Quick Setup (draft MUST NOT touch live store yet)
    const studioChoice = container.querySelector<HTMLButtonElement>('[data-setup-mode-choice="studio"]');
    expect(studioChoice).not.toBeNull();
    await act(async () => {
      studioChoice!.click();
    });
    expect(useSidraConfigStore.getState().manifest.mode.primary_mode).toBe(initialMode);
    expect(container.querySelector('[data-testid="workspace-setup-live-preview"]')?.getAttribute("data-preview-solver")).toBe("timeline");

    // Step 2: Advance & pick Nord Scholar + Minimal
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="setup-next-step-btn"]')?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-setup-theme-choice="nord-scholar"]')?.click();
      container.querySelector<HTMLButtonElement>('[data-setup-profile-choice="minimal"]')?.click();
    });
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe(initialTheme);

    // Switch through all 4 live preview tabs + Full Setup mode
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="setup-preview-tab-document"]')?.click();
    });
    expect(container.querySelector('[data-testid="setup-preview-document"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="setup-preview-tab-shell"]')?.click();
    });
    expect(container.querySelector('[data-testid="setup-preview-shell"]')).not.toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="setup-preview-tab-diff"]')?.click();
    });
    expect(container.querySelector('[data-testid="setup-preview-diff"]')?.textContent).toContain("nord-scholar");

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="setup-depth-full"]')?.click();
    });
    expect(container.querySelector('[data-testid="workspace-setup-full-form"]')).not.toBeNull();

    // Apply both Scope A & Scope B atomically
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="setup-apply-btn"]')?.click();
      await tick(20);
    });
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
    expect(useUserPreferencesStore.getState().preferences.interfaceProfile).toBe("minimal");
    expect(useSidraConfigStore.getState().manifest.mode.primary_mode).toBe("studio");

    // 1-click Undo restores both scopes cleanly
    const undoBtn = container.querySelector<HTMLButtonElement>('[data-testid="setup-undo-btn"]');
    expect(undoBtn).not.toBeNull();
    await act(async () => {
      undoBtn!.click();
      await tick(20);
    });
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe(initialTheme);
    expect(useSidraConfigStore.getState().manifest.mode.primary_mode).toBe(initialMode);
  });

  it("FirstVaultSetupFlow supports skip and Scope A offerWorkspaceSetupOnNewVault preference toggle", async () => {
    const onSkip = vi.fn();
    const onOpenChange = vi.fn();

    await act(async () => {
      root.render(
        <MemoryRouter>
          <FirstVaultSetupFlow open onOpenChange={onOpenChange} onSkipToEditor={onSkip} />
        </MemoryRouter>,
      );
    });

    const prefCheckbox = document.body.querySelector<HTMLButtonElement>('#offer-setup-new-vault');
    expect(prefCheckbox).not.toBeNull();
    await act(async () => {
      prefCheckbox!.click();
    });
    expect(useUserPreferencesStore.getState().preferences.offerWorkspaceSetupOnNewVault).toBe(false);

    const skipBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="skip-first-vault-setup"]');
    expect(skipBtn).not.toBeNull();
    await act(async () => {
      skipBtn!.click();
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("Vault Overview renders ActiveVaultHeroCard, 4-tile Health Strip, VaultPortfolioGrid search/layout, & collapsible reference pack", async () => {
    const vm = getVaultManager();
    await vm.initialize();
    await vm.createCloudVault("Portfolio Alpha", false);
    await vm.createCloudVault("Portfolio Beta", false);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <VaultSettings initialTab="vaults" hideTabs />
        </MemoryRouter>,
      );
      await tick(60);
    });

    expect(container.querySelector('[data-testid="active-vault-hero-card"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="vault-health-strip"]')?.children).toHaveLength(4);
    expect(container.querySelector('[data-testid="vault-portfolio-grid"]')).not.toBeNull();

    // Collapsed by default when >= 2 vaults exist; expands on toggle click
    expect(container.querySelector('[data-testid="provision-ideal-vaults-btn"]')).toBeNull();
    const togglePackBtn = container.querySelector<HTMLButtonElement>('[data-testid="toggle-reference-pack-btn"]');
    expect(togglePackBtn).not.toBeNull();
    await act(async () => {
      togglePackBtn!.click();
    });
    expect(container.querySelector('[data-testid="provision-ideal-vaults-btn"]')).not.toBeNull();

    // Hero 1-click Mode Switch updates active vault manifest
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-hero-mode="atlas"]')?.click();
      await tick(20);
    });
    expect(useSidraConfigStore.getState().manifest.mode.primary_mode).toBe("atlas");

    // Portfolio search filters cards cleanly
    const searchInput = container.querySelector<HTMLInputElement>('[data-testid="vault-portfolio-grid"] input');
    expect(searchInput).not.toBeNull();
    await act(async () => {
      setInputValue(searchInput!, "Beta");
    });
    expect(container.querySelectorAll('[data-portfolio-vault-id]').length).toBe(1);
  });

  it("Modernized vault_canvas_views & vault_import_export activate solvers, depth stepper, branch_filter, & export tab cleanly", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <SettingsHub mode="workspace_tab" active="vault_canvas_views" />
        </MemoryRouter>,
      );
    });

    // Solver card switches layoutMode
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-solver-card="fishbone"]')?.click();
    });
    expect(globalGraphInteractionStore.getState().layoutMode).toBe("fishbone");

    // Interactive depth stepper & branch_filter input write live to .sidra/config.json
    const initialDepth = useSidraConfigStore.getState().config.deep_explorer.default_depth;
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="explorer-depth-inc"]')?.click();
    });
    expect(useSidraConfigStore.getState().config.deep_explorer.default_depth).toBe(initialDepth + 1);

    const branchInput = container.querySelector<HTMLInputElement>('[data-testid="explorer-branch-filter-input"]');
    expect(branchInput).not.toBeNull();
    await act(async () => {
      setInputValue(branchInput!, "research-root");
    });
    expect(useSidraConfigStore.getState().config.deep_explorer.branch_filter).toBe("research-root");

    // #export-vault anchor automatically activates Export tab without hidden clicks
    await act(async () => {
      useSettingsHubStore.getState().selectSettings("vault_import_export", "export-vault");
      await tick(60);
    });
    expect(document.getElementById("export-vault")?.getAttribute("data-state")).toBe("active");
  });
});
