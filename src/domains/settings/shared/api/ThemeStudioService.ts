/**
 * Theme Studio Service — 3-Tier `--sidra-*` token resolution, 6-pair WCAG Contrast Matrix,
 * 1-Click Auto-Fix Contrast, Custom Theme Presets CRUD, and `.sidra-theme.json` portability (ADR-0020).
 */

import { z } from 'zod';
import {
  autoAdjustContrastHsl,
  evaluateContrastCompliance,
} from '@/global/utils/color-utils';
import {
  resolveThemePreset,
  type ThemePresetPalette,
} from '@/domains/settings/shared/utils/themePresets';
import {
  customThemeDefinitionSchema,
  type AppearanceConfigBlock,
  type CustomThemeDefinition,
  type EffectiveRuntimeConfig,
} from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import { sidraBundleService } from '@/domains/vault/shared/api/SidraBundleService';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';

export interface ContrastMatrixPairReport {
  id: string;
  label: string;
  fgKey: keyof ThemePresetPalette;
  bgKey: keyof ThemePresetPalette;
  fg: string;
  bg: string;
  ratio: number;
  passesAA: boolean;
  passesAAA: boolean;
}

export interface ContrastMatrixReport {
  pairs: ContrastMatrixPairReport[];
  minRatio: number;
  passesAllAA: boolean;
  passesAllAAA: boolean;
  targetRatio: number;
}

export const sidraThemePackageSchema = z.object({
  schema: z.literal('sidra-theme-v1'),
  theme: customThemeDefinitionSchema,
});

export type SidraThemePackage = z.infer<typeof sidraThemePackageSchema>;

/** Resolves effective ThemePresetPalette combining active preset with live Scope A token overrides. */
export function resolveEffectivePalette(
  input: EffectiveRuntimeConfig | AppearanceConfigBlock = useUserPreferencesStore.getState().preferences.appearance,
): ThemePresetPalette {
  const appearance = 'appearance' in input ? input.appearance : input;
  const preset = resolveThemePreset(appearance.theme, appearance.custom_themes);
  const ov = {
    ...(preset.tokenOverrides ?? {}),
    ...(appearance.token_overrides ?? {}),
  };
  return {
    ...preset.colors,
    primary: ov['core.primary'] ?? ov['tier1.primary'] ?? preset.colors.primary,
    accent: ov['core.accent'] ?? ov['tier1.accent'] ?? preset.colors.accent,
    background: ov['core.background'] ?? ov['tier1.bg-base'] ?? preset.colors.background,
    foreground: ov['core.foreground'] ?? ov['tier1.text-primary'] ?? preset.colors.foreground,
    canvasBackground: ov['core.canvasBackground'] ?? ov['tier1.bg-canvas'] ?? preset.colors.canvasBackground,
    nodeGlow: ov['core.nodeGlow'] ?? preset.colors.nodeGlow,
    linkColor: ov['core.linkColor'] ?? preset.colors.linkColor,
    folderNodeColor: ov['core.folderNodeColor'] ?? preset.colors.folderNodeColor,
    fileNodeColor: ov['core.fileNodeColor'] ?? preset.colors.fileNodeColor,
    card: ov['tier1.bg-surface'] ?? preset.colors.card,
    cardForeground: ov['tier1.card-foreground'] ?? preset.colors.cardForeground,
    textMuted: ov['tier1.text-muted'] ?? preset.colors.textMuted,
    primaryForeground: ov['tier1.text-on-primary'] ?? preset.colors.primaryForeground,
    sidebarBackground: ov['chrome.sidebar_bg'] ?? preset.colors.sidebarBackground,
    sidebarForeground: ov['chrome.sidebar_fg'] ?? preset.colors.sidebarForeground,
    labelBg: ov['tier1.graph-label-bg'] ?? preset.colors.labelBg,
  };
}

/** Evaluates 6 critical surface/foreground pairs against WCAG AA (4.5:1) / AAA (7.0:1). */
export function evaluateThemeContrastMatrix(
  colors: ThemePresetPalette,
  targetRatio = 4.5,
): ContrastMatrixReport {
  const definitions: Array<{
    id: string;
    label: string;
    fgKey: keyof ThemePresetPalette;
    bgKey: keyof ThemePresetPalette;
  }> = [
    { id: 'body-text', label: 'Body Text / Canvas Base', fgKey: 'foreground', bgKey: 'background' },
    { id: 'card-surface', label: 'Card Text / Surface', fgKey: 'cardForeground', bgKey: 'card' },
    { id: 'muted-legibility', label: 'Muted Text / Base', fgKey: 'textMuted', bgKey: 'background' },
    { id: 'sidebar-dock', label: 'Sidebar Dock Text / Bg', fgKey: 'sidebarForeground', bgKey: 'sidebarBackground' },
    { id: 'primary-badge', label: 'On-Primary / Primary', fgKey: 'primaryForeground', bgKey: 'primary' },
    { id: 'canvas-label', label: 'Graph Text / Label Bg', fgKey: 'foreground', bgKey: 'labelBg' },
  ];

  const pairs: ContrastMatrixPairReport[] = definitions.map((d) => {
    const fg = colors[d.fgKey];
    const bg = colors[d.bgKey];
    const ev = evaluateContrastCompliance(fg, bg);
    return {
      ...d,
      fg,
      bg,
      ratio: ev.ratio,
      passesAA: ev.passesAA,
      passesAAA: ev.passesAAA,
    };
  });

  const minRatio = pairs.reduce((min, p) => Math.min(min, p.ratio), Number.POSITIVE_INFINITY);
  return {
    pairs,
    minRatio: Number((Number.isFinite(minRatio) ? minRatio : 0).toFixed(2)),
    passesAllAA: pairs.every((p) => p.passesAA),
    passesAllAAA: pairs.every((p) => p.passesAAA),
    targetRatio,
  };
}

export function autoFixPaletteContrast(
  colors: ThemePresetPalette,
  targetRatio = 4.5,
): { fixedColors: ThemePresetPalette; before: ContrastMatrixReport; after: ContrastMatrixReport } {
  const before = evaluateThemeContrastMatrix(colors, targetRatio);
  const next: ThemePresetPalette = { ...colors };

  for (const pair of before.pairs) {
    if (pair.ratio < targetRatio) {
      next[pair.fgKey] = autoAdjustContrastHsl(next[pair.fgKey], next[pair.bgKey], targetRatio);
    }
  }
  const afterCheck = evaluateContrastCompliance(next.foreground, next.labelBg);
  if (afterCheck.ratio < targetRatio) {
    next.labelBg = next.card;
  }

  return {
    fixedColors: next,
    before,
    after: evaluateThemeContrastMatrix(next, targetRatio),
  };
}

function slugifyThemeId(label: string): string {
  const base = label.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '');
  return base || 'custom-theme';
}

export class ThemeStudioService {
  async createCustomThemePreset(
    params: {
      id?: string;
      label: string;
      description?: string;
      basePresetId?: string;
      mode?: 'dark' | 'light';
      colors?: Partial<ThemePresetPalette>;
      tokenOverrides?: Record<string, string>;
    },
    vaultId?: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<CustomThemeDefinition> {
    const activeVaultId = vaultId || unifiedConfigEngine.getActiveVaultId();
    const app = useUserPreferencesStore.getState().preferences.appearance;
    const base = resolveThemePreset(params.basePresetId || app.theme, app.custom_themes);

    const slug = slugifyThemeId(params.id || params.label);
    const id = app.custom_themes.some((t) => t.id === slug)
      ? `${slug}-${Math.random().toString(36).slice(2, 6)}`
      : slug;

    const customTheme: CustomThemeDefinition = {
      id,
      label: params.label.trim() || 'Custom Theme',
      description: params.description?.trim() ?? `Custom theme forked from ${base.label}`,
      mode: params.mode ?? base.mode,
      base_preset: base.id,
      colors: {
        ...base.colors,
        ...(params.colors ?? {}),
      },
      token_overrides: {
        ...(base.tokenOverrides ?? {}),
        ...(params.tokenOverrides ?? {}),
      },
    };

    await sidraBundleService.saveTextAsset(
      activeVaultId,
      `.sidra/themes/${customTheme.id}/theme.json`,
      JSON.stringify(customTheme, null, 2),
      dirHandle,
    );

    useUserPreferencesStore.getState().updateAppearance((draft) => {
      draft.custom_themes = [...draft.custom_themes, customTheme];
      draft.theme = customTheme.id;
      draft.mode = customTheme.mode;
      draft.token_overrides = {};
    });
    return customTheme;
  }

  async duplicateThemePreset(
    sourcePresetId?: string,
    newLabel?: string,
    vaultId?: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<CustomThemeDefinition> {
    const app = useUserPreferencesStore.getState().preferences.appearance;
    const base = resolveThemePreset(sourcePresetId || app.theme, app.custom_themes);
    return this.createCustomThemePreset(
      {
        label: newLabel?.trim() || `${base.label} Remix`,
        basePresetId: base.id,
        mode: base.mode,
        colors: base.colors,
        tokenOverrides: { ...(base.tokenOverrides ?? {}), ...(app.token_overrides ?? {}) },
      },
      vaultId,
      dirHandle,
    );
  }

  async updateCustomThemeTokens(
    presetId: string,
    updates: {
      label?: string;
      mode?: 'dark' | 'light';
      colorsPatch?: Partial<ThemePresetPalette>;
      tokenOverridesPatch?: Record<string, string>;
    },
    vaultId?: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<CustomThemeDefinition | null> {
    const activeVaultId = vaultId || unifiedConfigEngine.getActiveVaultId();
    const app = useUserPreferencesStore.getState().preferences.appearance;
    const idx = app.custom_themes.findIndex((t) => t.id === presetId);
    if (idx === -1) return null;

    const existing = app.custom_themes[idx];
    const next: CustomThemeDefinition = {
      ...existing,
      label: updates.label ?? existing.label,
      mode: updates.mode ?? existing.mode,
      colors: {
        ...existing.colors,
        ...(updates.colorsPatch ?? {}),
      },
      token_overrides: {
        ...(existing.token_overrides ?? {}),
        ...(updates.tokenOverridesPatch ?? {}),
      },
    };

    await sidraBundleService.saveTextAsset(
      activeVaultId,
      `.sidra/themes/${presetId}/theme.json`,
      JSON.stringify(next, null, 2),
      dirHandle,
    );

    useUserPreferencesStore.getState().updateAppearance((draft) => {
      const targetIdx = draft.custom_themes.findIndex((t) => t.id === presetId);
      if (targetIdx !== -1) {
        draft.custom_themes[targetIdx] = next;
        if (draft.theme === presetId) {
          draft.mode = next.mode;
        }
      }
    });
    return next;
  }

  async updateLiveTokenOverride(
    key: string,
    value: string,
    vaultId?: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<void> {
    const activeVaultId = vaultId || unifiedConfigEngine.getActiveVaultId();
    const appSnapshot = useUserPreferencesStore.getState().preferences.appearance;
    const customIdx = appSnapshot.custom_themes.findIndex((t) => t.id === appSnapshot.theme);

    let updatedCustomTheme: CustomThemeDefinition | null = null;
    useUserPreferencesStore.getState().updateAppearance((draft) => {
      const idx = draft.custom_themes.findIndex((t) => t.id === draft.theme);
      if (idx !== -1 && key.startsWith('core.')) {
        const paletteKey = key.slice('core.'.length);
        draft.custom_themes[idx].colors[paletteKey] = value;
        updatedCustomTheme = structuredClone(draft.custom_themes[idx]);
      } else if (!value.trim()) {
        delete draft.token_overrides[key];
      } else {
        draft.token_overrides[key] = value.trim();
      }
    });

    if (customIdx !== -1 && updatedCustomTheme) {
      const themeCopy = updatedCustomTheme as CustomThemeDefinition;
      await sidraBundleService.saveTextAsset(
        activeVaultId,
        `.sidra/themes/${themeCopy.id}/theme.json`,
        JSON.stringify(themeCopy, null, 2),
        dirHandle,
      );
    }
  }

  async deleteCustomThemePreset(
    presetId: string,
    _vaultId?: string,
    _dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<boolean> {
    const app = useUserPreferencesStore.getState().preferences.appearance;
    if (!app.custom_themes.some((t) => t.id === presetId)) return false;
    useUserPreferencesStore.getState().updateAppearance((draft) => {
      draft.custom_themes = draft.custom_themes.filter((t) => t.id !== presetId);
      if (draft.theme === presetId) {
        draft.theme = 'sidra-midnight';
        draft.mode = 'dark';
      }
    });
    return true;
  }

  async autoFixContrast(
    options?: { vaultId?: string; targetRatio?: number; dirHandle?: FileSystemDirectoryHandle | null },
  ): Promise<{ before: ContrastMatrixReport; after: ContrastMatrixReport }> {
    const activeVaultId = options?.vaultId || unifiedConfigEngine.getActiveVaultId();
    const appSnapshot = useUserPreferencesStore.getState().preferences.appearance;
    const preset = resolveThemePreset(appSnapshot.theme, appSnapshot.custom_themes);
    const target = options?.targetRatio ?? (preset.isHighContrast ? 7.0 : 4.5);
    const effective = resolveEffectivePalette(appSnapshot);
    const { fixedColors, before, after } = autoFixPaletteContrast(effective, target);

    let updatedCustomTheme: CustomThemeDefinition | null = null;
    useUserPreferencesStore.getState().updateAppearance((draft) => {
      const customIdx = draft.custom_themes.findIndex((t) => t.id === draft.theme);
      if (customIdx !== -1) {
        draft.custom_themes[customIdx] = {
          ...draft.custom_themes[customIdx],
          colors: { ...fixedColors },
        };
        delete draft.token_overrides['core.foreground'];
        delete draft.token_overrides['tier1.text-muted'];
        delete draft.token_overrides['tier1.card-foreground'];
        delete draft.token_overrides['tier1.text-on-primary'];
        delete draft.token_overrides['chrome.sidebar_fg'];
        updatedCustomTheme = structuredClone(draft.custom_themes[customIdx]);
      } else {
        draft.token_overrides['core.foreground'] = fixedColors.foreground;
        draft.token_overrides['tier1.text-muted'] = fixedColors.textMuted;
        draft.token_overrides['tier1.card-foreground'] = fixedColors.cardForeground;
        draft.token_overrides['tier1.text-on-primary'] = fixedColors.primaryForeground;
        draft.token_overrides['chrome.sidebar_fg'] = fixedColors.sidebarForeground;
        draft.token_overrides['tier1.graph-label-bg'] = fixedColors.labelBg;
      }
    });

    if (updatedCustomTheme) {
      const themeCopy = updatedCustomTheme as CustomThemeDefinition;
      await sidraBundleService.saveTextAsset(
        activeVaultId,
        `.sidra/themes/${themeCopy.id}/theme.json`,
        JSON.stringify(themeCopy, null, 2),
        options?.dirHandle,
      );
    }

    return { before, after };
  }

  exportSidraThemeJson(presetId?: string): string {
    const app = useUserPreferencesStore.getState().preferences.appearance;
    const preset = resolveThemePreset(presetId || app.theme, app.custom_themes);
    const pkg: SidraThemePackage = {
      schema: 'sidra-theme-v1',
      theme: {
        id: preset.id,
        label: preset.label,
        description: preset.description,
        mode: preset.mode,
        base_preset: preset.id,
        colors: { ...preset.colors },
        token_overrides: { ...(preset.tokenOverrides ?? {}), ...(app.token_overrides ?? {}) },
      },
    };
    return JSON.stringify(pkg, null, 2);
  }

  async importSidraThemeJson(
    rawJson: string,
    vaultId?: string,
    dirHandle?: FileSystemDirectoryHandle | null,
  ): Promise<{ ok: boolean; theme?: CustomThemeDefinition; error?: string }> {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawJson);
    } catch {
      return { ok: false, error: 'JSON berkas .sidra-theme.json tidak valid.' };
    }

    const pkgResult = sidraThemePackageSchema.safeParse(parsedJson);
    const bareResult = pkgResult.success ? null : customThemeDefinitionSchema.safeParse(parsedJson);
    const themeDef = pkgResult.success ? pkgResult.data.theme : bareResult?.success ? bareResult.data : null;

    if (!themeDef) {
      return { ok: false, error: 'Struktur tema .sidra-theme.json tidak sesuai skema sidra-theme-v1.' };
    }

    const activeVaultId = vaultId || unifiedConfigEngine.getActiveVaultId();
    await sidraBundleService.saveTextAsset(
      activeVaultId,
      `.sidra/themes/${themeDef.id}/theme.json`,
      JSON.stringify(themeDef, null, 2),
      dirHandle,
    );

    useUserPreferencesStore.getState().updateAppearance((draft) => {
      const others = draft.custom_themes.filter((t) => t.id !== themeDef.id);
      draft.custom_themes = [...others, themeDef];
      draft.theme = themeDef.id;
      draft.mode = themeDef.mode;
      draft.token_overrides = {};
    });
    return { ok: true, theme: themeDef };
  }
}

export const themeStudioService = new ThemeStudioService();
