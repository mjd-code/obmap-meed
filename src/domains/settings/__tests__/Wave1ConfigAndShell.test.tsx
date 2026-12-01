import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsHub } from "@/domains/settings/components/SettingsHub";
import {
  loadVaultSidraConfigFromLocal,
  saveVaultSidraConfigToLocal,
} from "@/domains/settings/shared/api/VaultConfigFile";
import {
  formatAppConfigJson,
  validateAppConfigJson,
} from "@/domains/settings/shared/utils/configSchemaValidator";
import {
  applyPresetToManifest,
  BUILT_IN_PRESETS,
  computePresetImpactDiff,
} from "@/domains/settings/shared/utils/presetCatalog";
import { buildDefaultVaultManifestV4 } from "@/domains/settings/shared/utils/sidraConfigV4.schema";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { WorkspaceGlobalHeader } from "@/domains/workspace/components/WorkspaceGlobalHeader";
import { SidebarPanel } from "@/domains/workspace/components/WorkspaceSidebarPanel";
import { useUIStore } from "@/global/stores";

// Stable (referentially identical) auth snapshot: a fresh object per render would
// retrigger `profileForm.reset` effects in account settings and loop forever.
const STABLE_AUTH = vi.hoisted(() => ({
  user: { id: "user-1", email: "aras@sidra.app" },
  session: { access_token: "token" },
  profile: {
    username: "aras",
    display_name: "Aras Wicaksono",
    bio: "",
    is_public: true,
    avatar_url: null,
    account_status: "approved",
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

describe("Stage 02 Wave 1: .sidra/config.json Schema v4, 3-Zone Header & Pin-able Sidebars", () => {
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
  });

  beforeEach(() => {
    localStorage.clear();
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

  it("validates and formats 7-block Vault Manifest v4 (.sidra/config.json) and rejects malformed or Scope A/C payloads", () => {
    const valid = buildDefaultVaultManifestV4({ vaultId: "v-1", name: "Atlas Riset" });
    expect(valid.meta.schema_version).toBe(4);
    const rawValid = JSON.stringify(valid, null, 2);

    const ok = validateAppConfigJson(rawValid);
    expect(ok.valid).toBe(true);
    expect(ok.errors).toEqual([]);
    expect(formatAppConfigJson(rawValid).ok).toBe(true);

    const badSyntax = validateAppConfigJson('{\n  "meta": }\n');
    expect(badSyntax.valid).toBe(false);
    expect(badSyntax.errors[0]?.line).toBeTypeOf("number");

    const missingBlock = structuredClone(valid) as unknown as Record<string, unknown>;
    delete missingBlock.study_rules;
    const missingRes = validateAppConfigJson(JSON.stringify(missingBlock, null, 2));
    expect(missingRes.valid).toBe(false);
    expect(missingRes.errors.some((e) => e.property === "study_rules")).toBe(true);

    const badSdk = structuredClone(valid);
    (badSdk.meta as { sdk: string }).sdk = "@other/sdk";
    const badSdkRes = validateAppConfigJson(JSON.stringify(badSdk, null, 2));
    expect(badSdkRes.valid).toBe(false);
    expect(badSdkRes.errors.some((e) => e.property === "meta.sdk")).toBe(true);

    const badEnum = structuredClone(valid);
    (badEnum.mode as { primary_mode: string }).primary_mode = "invalid_mode";
    const badEnumRes = validateAppConfigJson(JSON.stringify(badEnum, null, 2));
    expect(badEnumRes.valid).toBe(false);
    expect(badEnumRes.errors.some((e) => e.property === "mode.primary_mode")).toBe(true);

    const leakedScopeA = {
      ...(structuredClone(valid) as unknown as Record<string, unknown>),
      appearance: { theme: "daylight-paper" },
    };
    const leakRes = validateAppConfigJson(JSON.stringify(leakedScopeA, null, 2));
    expect(leakRes.valid).toBe(false);
    expect(leakRes.errors.some((e) => e.property === "appearance")).toBe(true);
  });

  it("computes preset impact diffs, applies Core Presets to Scope B manifest, and preserves Scope A prefs", () => {
    useUserPreferencesStore.getState().patchAppearance({ theme: "nord-scholar" });
    const base = buildDefaultVaultManifestV4({ vaultId: "v-2", name: "Studio Vault" });
    const academyPreset = BUILT_IN_PRESETS.find((p) => p.id === "core-academy");
    expect(academyPreset).toBeDefined();

    const diffs = computePresetImpactDiff(base, academyPreset!);
    expect(diffs.some((d) => d.path === "mode.primary_mode" && d.after === "academy")).toBe(true);
    expect(diffs.some((d) => d.path === "study_rules.enabled" && d.after === "true")).toBe(true);
    expect(diffs.some((d) => d.path.startsWith("appearance."))).toBe(false);

    const next = applyPresetToManifest(base, academyPreset!);
    expect(next.mode.primary_mode).toBe("academy");
    expect(next.study_rules.enabled).toBe(true);
    expect(saveVaultSidraConfigToLocal("v-2", next)).toBe(true);

    const loaded = loadVaultSidraConfigFromLocal("v-2", "Studio Vault");
    expect(loaded.mode.starter_id).toBe("core-academy");
    expect(loaded.study_rules.zen_focus_mode).toBe(true);
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
  });

  it("manages pin states in useUIStore and renders Pin/Unpin + Vault Switcher in both sidebars", async () => {
    const ui = useUIStore.getState();
    ui.setActiveTool("files");
    ui.setRightSidebarOpen(true);
    ui.setLeftSidebarPinned(true);
    ui.closeUnpinnedSidebars();

    expect(useUIStore.getState().activeTool).toBe("files");
    expect(useUIStore.getState().rightSidebarOpen).toBe(false);

    const vaults = [{ id: "v-1", name: "Vault Utama", location: "cloud" as const, nodeCount: 4 }];
    await act(async () => {
      root.render(
        <div className="flex h-[500px]">
          <SidebarPanel
            side="left"
            activeTool="files"
            onClose={vi.fn()}
            isVaultMode
            vaultName="Vault Utama"
            currentVaultId="v-1"
            availableVaults={vaults}
            onSwitchVault={vi.fn()}
          />
          <SidebarPanel
            side="right"
            activeTool="settings"
            onClose={vi.fn()}
            isVaultMode
            vaultName="Vault Utama"
            currentVaultId="v-1"
            availableVaults={vaults}
            onSwitchVault={vi.fn()}
          />
        </div>,
      );
    });

    const leftPinBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Unpin left sidebar"]');
    const rightPinBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Pin right sidebar"]');
    expect(leftPinBtn).not.toBeNull();
    expect(rightPinBtn).not.toBeNull();

    const switchVaultBtns = container.querySelectorAll('button[aria-label="Switch vault"]');
    expect(switchVaultBtns).toHaveLength(1);

    await act(async () => {
      rightPinBtn!.click();
    });
    expect(useUIStore.getState().rightSidebarPinned).toBe(true);
  });

  it("renders 3-Zone WorkspaceGlobalHeader without vault switcher and SettingsHub full_page mode", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/settings/account"]}>
          <WorkspaceGlobalHeader />
          <SettingsHub mode="full_page" active="account" />
        </MemoryRouter>,
      );
    });

    const nav = container.querySelector('nav[aria-label="Navigasi 3 Pilar"]');
    expect(nav).not.toBeNull();
    expect(nav?.textContent).toContain("Explore");
    expect(nav?.textContent).toContain("Profile");
    expect(nav?.textContent).toContain("Editor");

    const header = container.querySelector("header");
    expect(header?.textContent).toContain("Sidra");
    expect(header?.querySelector('button[aria-label="Switch vault"]')).toBeNull();

    const profileMenuBtn = container.querySelector('button[aria-label="User Profile Menu"]');
    expect(profileMenuBtn).not.toBeNull();
    expect(container.textContent).toContain("Full Page");
  });
});
