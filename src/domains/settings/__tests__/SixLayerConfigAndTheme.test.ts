import { describe, it, expect, beforeEach } from "vitest";
import { resolveCascadingConfig } from "@/domains/settings/shared/api/UnifiedConfigEngine";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  applyThemeToDOM,
  defaultTheme,
  sanitizeScopedCssSnippet,
  useThemeStore,
} from "@/domains/settings/shared/stores/useThemeStore";
import { THEME_PRESET_LIST } from "@/domains/settings/shared/utils/themePresets";
import {
  autoAdjustContrastHsl,
  computeContrastRatio,
  evaluateContrastCompliance,
} from "@/global/utils/color-utils";
import { resolveSemanticCanvasTokens } from "@/domains/graph/shared/utils/theme";

describe("STEP-01.5: 6-Layer Cascading Config & Unified Theme Engine", () => {
  beforeEach(() => {
    useThemeStore.getState().resetTheme();
  });

  it("resolves layers in strict 1.system -> 2.org_policy -> 3.vault -> 4.user -> 5.leaf -> 6.session priority", () => {
    const cascade = {
      system: "system-val",
      org_policy: "org-val",
      vault: "vault-val",
      user: "user-val",
      leaf: "leaf-val",
      session: "session-val",
    };

    expect(resolveCascadingConfig(cascade)).toEqual({
      value: "session-val",
      sourceLayer: "session",
      isLockedByAdmin: false,
    });

    expect(
      resolveCascadingConfig({
        system: "system-val",
        vault: "vault-val",
        user: "user-val",
      })
    ).toEqual({
      value: "user-val",
      sourceLayer: "user",
      isLockedByAdmin: false,
    });
  });

  it("prevents layers 3-6 from overriding org_policy when locked by Org/Superadmin", () => {
    const lockedRes = resolveCascadingConfig(
      {
        system: "sys",
        vault: "vault-override",
        user: "user-override",
        leaf: "leaf-override",
        session: "session-override",
      },
      { value: "enforced-org-policy", locked: true },
      false
    );

    expect(lockedRes).toEqual({
      value: "enforced-org-policy",
      sourceLayer: "org_policy",
      isLockedByAdmin: true,
    });

    const adminOverride = resolveCascadingConfig(
      {
        system: "sys",
        session: "admin-test-override",
      },
      { value: "enforced-org-policy", locked: true },
      true
    );

    expect(adminOverride).toEqual({
      value: "admin-test-override",
      sourceLayer: "session",
      isLockedByAdmin: true,
    });
  });

  it("sanitizes unsafe CSS snippets and scopes valid selectors under .sidra-themed-root", () => {
    const raw = `
      @import url('https://evil.test/x.css');
      .card { background-image: url(https://evil.test/track.png); }
      .note-title { color: #ff00aa; letter-spacing: 0.02em; }
      .sidra-themed-root .badge { border-radius: 6px; }
    `;

    const result = sanitizeScopedCssSnippet(raw);
    expect(result.rejectedRules.length).toBeGreaterThanOrEqual(1);
    expect(result.sanitizedCss).not.toContain("@import");
    expect(result.sanitizedCss).not.toContain("url(");
    expect(result.sanitizedCss).toContain(".sidra-themed-root .note-title");
    expect(result.sanitizedCss).toContain(".sidra-themed-root .badge");
  });

  it("projects unified --sidra-* semantic tokens onto DOM root for Canvas2D consumption", () => {
    applyThemeToDOM(defaultTheme);
    const root = document.documentElement;
    expect(root.classList.contains("sidra-themed-root")).toBe(true);
    expect(root.style.getPropertyValue("--sidra-bg-canvas")).toBe(
      `hsl(${defaultTheme.colors.canvasBackground})`
    );
    expect(root.style.getPropertyValue("--sidra-node-folder")).toBe(
      `hsl(${defaultTheme.colors.folderNodeColor})`
    );
    expect(root.style.getPropertyValue("--sidra-accent")).toBe(
      `hsl(${defaultTheme.colors.accent})`
    );

    const tokens = resolveSemanticCanvasTokens();
    expect(tokens.bgCanvas).toBeTruthy();
    expect(tokens.nodeFolder).toBeTruthy();
    expect(tokens.edgeDefault).toBeTruthy();
  });

  it("validates WCAG contrast across all 6 UI-STEP-01 presets and projects --sidra-* surface/semantic/typography tokens", () => {
    for (const preset of THEME_PRESET_LIST) {
      const evalResult = evaluateContrastCompliance(
        preset.colors.foreground,
        preset.colors.background,
      );
      expect(evalResult.passesAA).toBe(true);
      if (preset.isHighContrast) {
        expect(evalResult.passesAAA).toBe(true);
      }
    }

    const lowContrastAdjusted = autoAdjustContrastHsl("240 10% 25%", "240 15% 5%", 4.5);
    expect(computeContrastRatio(lowContrastAdjusted, "240 15% 5%")).toBeGreaterThanOrEqual(4.5);

    const store = useThemeStore.getState();
    store.setPreset("daylight-paper");
    store.updateTypography({ uiScale: 1.1, uiFont: "Plus Jakarta Sans" });
    store.updateLayout({ density: "compact" });

    const root = document.documentElement;
    expect(root.getAttribute("data-theme")).toBe("daylight-paper");
    expect(root.getAttribute("data-density")).toBe("compact");
    expect(root.classList.contains("light")).toBe(true);
    expect(root.style.getPropertyValue("--sidra-ui-scale")).toBe("1.1");
    expect(root.style.getPropertyValue("--sidra-font-ui")).toContain("Plus Jakarta Sans");
    expect(root.style.getPropertyValue("--sidra-success")).toBeTruthy();
    expect(root.style.getPropertyValue("--sidra-warning")).toBeTruthy();
    expect(root.style.getPropertyValue("--sidra-danger")).toBeTruthy();
    expect(root.style.getPropertyValue("--sidra-info")).toBeTruthy();

    store.setPreset("sidra-midnight");
    expect(root.getAttribute("data-theme")).toBe("sidra-midnight");
    expect(root.classList.contains("dark")).toBe(true);
  });

  it("persists Scope A appearance in UserPreferencesStore and syncs boot hydration", () => {
    useThemeStore.getState().setPreset("nord-scholar");
    expect(useUserPreferencesStore.getState().preferences.appearance.theme).toBe("nord-scholar");
    expect(useUserPreferencesStore.getState().hasCustomized).toBe(true);

    useThemeStore.getState().hydrateAppearanceOnBoot();
    expect(document.documentElement.getAttribute("data-theme")).toBe("nord-scholar");
    expect(document.documentElement.style.getPropertyValue("--sidra-bg-canvas")).toBeTruthy();
  });
});
