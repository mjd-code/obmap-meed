/**
 * Headless controller for SettingsAppearanceSection (AGENTS.md Rule 7 & Rule 8).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fontEngine } from '@/domains/settings/shared/api/FontEngine';
import {
  evaluateThemeContrastMatrix,
  resolveEffectivePalette,
  themeStudioService,
} from '@/domains/settings/shared/api/ThemeStudioService';
import { unifiedConfigEngine } from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { useSidraConfigStore } from '@/domains/settings/shared/stores/useSidraConfigStore';
import { useUserPreferencesStore } from '@/domains/settings/shared/stores/useUserPreferencesStore';
import {
  useThemeStore,
  type AppearanceDensity,
  type AppearanceMode,
  type AppearanceRadiusPreset,
  type ColorblindPreviewMode,
} from '@/domains/settings/shared/stores/useThemeStore';
import {
  deleteVaultCssSnippetFile,
  reorderVaultCssSnippetPriority,
  saveVaultCssSnippetFile,
  toggleVaultCssSnippetFile,
} from '@/domains/settings/shared/utils/cssTokenizerSanitizer';
import {
  THEME_PRESET_LIST,
  resolveThemePreset,
  type ThemePresetId,
} from '@/domains/settings/shared/utils/themePresets';
import {
  autoAdjustContrastHsl,
  evaluateContrastCompliance,
} from '@/global/utils/color-utils';
import { useBrandConfig } from '@/global/config/brand.config';

export const UI_FONT_OPTIONS = ['Inter', 'Plus Jakarta Sans', 'OpenDyslexic', 'System'] as const;
export const PROSE_FONT_OPTIONS = [
  'Inter',
  'Newsreader',
  'Source Serif 4',
  'OpenDyslexic',
  'System',
] as const;
export const MONO_FONT_OPTIONS = ['JetBrains Mono', 'Fira Code', 'System Mono'] as const;

export const MODE_OPTIONS: Array<{ value: AppearanceMode; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

export const DENSITY_OPTIONS: Array<{ value: AppearanceDensity; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'spacious', label: 'Spacious' },
];

export const RADIUS_OPTIONS: Array<{ value: AppearanceRadiusPreset; label: string }> = [
  { value: 'sharp', label: 'Sharp' },
  { value: 'subtle', label: 'Subtle' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'soft', label: 'Soft' },
];

export function useSettingsAppearanceController() {
  const brand = useBrandConfig();
  const theme = useThemeStore((s) => s.theme);
  const appearance = useThemeStore((s) => s.appearance);
  const customCssSnippet = useThemeStore((s) => s.customCssSnippet);
  const setPreset = useThemeStore((s) => s.setPreset);
  const setMode = useThemeStore((s) => s.setMode);
  const updateColor = useThemeStore((s) => s.updateColor);
  const updateTypography = useThemeStore((s) => s.updateTypography);
  const updateLayout = useThemeStore((s) => s.updateLayout);
  const updateMotion = useThemeStore((s) => s.updateMotion);
  const setCustomCssSnippet = useThemeStore((s) => s.setCustomCssSnippet);
  const resetTheme = useThemeStore((s) => s.resetTheme);

  const vaultConfig = useSidraConfigStore((s) => s.config);
  const userAppearance = useUserPreferencesStore((s) => s.preferences.appearance);
  const activeVaultId = vaultConfig.meta.vault_id;

  const [cssDraft, setCssDraft] = useState(customCssSnippet);
  const [rejectedRules, setRejectedRules] = useState<string[]>([]);
  const [fontStatusMessage, setFontStatusMessage] = useState<string | null>(null);
  const [studioStatusMessage, setStudioStatusMessage] = useState<string | null>(null);
  const prevSnippetRef = useRef(customCssSnippet);

  useEffect(() => {
    if (prevSnippetRef.current !== customCssSnippet) {
      prevSnippetRef.current = customCssSnippet;
      setCssDraft(customCssSnippet);
    }
  }, [customCssSnippet]);

  const policyMeta = unifiedConfigEngine.resolvePath('appearance.theme');
  const presets = useMemo(
    () =>
      THEME_PRESET_LIST.map((preset) =>
        preset.id === 'sidra-midnight'
          ? { ...preset, label: `${brand.name} Midnight` }
          : preset,
      ),
    [brand.name],
  );
  const activePreset = useMemo(
    () => resolveThemePreset(appearance.presetId, appearance.customThemes),
    [appearance.customThemes, appearance.presetId],
  );
  const effectivePalette = useMemo(
    () => resolveEffectivePalette(userAppearance),
    [userAppearance],
  );
  const contrastMatrix = useMemo(
    () => evaluateThemeContrastMatrix(effectivePalette, activePreset.isHighContrast ? 7.0 : 4.5),
    [activePreset.isHighContrast, effectivePalette],
  );
  const contrastReport = useMemo(
    () => evaluateContrastCompliance(theme.colors.foreground, theme.colors.background),
    [theme.colors.foreground, theme.colors.background],
  );

  const handleAutoAdjustContrast = useCallback(() => {
    const adjusted = autoAdjustContrastHsl(
      theme.colors.foreground,
      theme.colors.background,
      4.5,
    );
    updateColor('foreground', adjusted);
  }, [theme.colors.background, theme.colors.foreground, updateColor]);

  const handleAutoFixMatrixContrast = useCallback(async () => {
    const { after } = await themeStudioService.autoFixContrast({ vaultId: activeVaultId });
    setStudioStatusMessage(
      after.passesAllAA
        ? `Kontras diperbaiki otomatis (min ${after.minRatio}:1 WCAG compliant).`
        : `Kontras diperbarui (min ${after.minRatio}:1).`,
    );
  }, [activeVaultId]);

  const handleApplyCss = useCallback(() => {
    const result = setCustomCssSnippet(cssDraft);
    setRejectedRules(result.rejectedRules);
  }, [cssDraft, setCustomCssSnippet]);

  const handleSaveSnippetFile = useCallback(
    async (name: string, css: string) => {
      const { file, sanitizeResult } = await saveVaultCssSnippetFile(activeVaultId, name, css);
      setRejectedRules(sanitizeResult.rejectedRules);
      setStudioStatusMessage(`Snippet disimpan ke ${file.path}.`);
    },
    [activeVaultId],
  );

  const handleToggleSnippetFile = useCallback(
    (id: string, enabled: boolean) => toggleVaultCssSnippetFile(activeVaultId, id, enabled),
    [activeVaultId],
  );
  const handleReorderSnippetFile = useCallback(
    (id: string, direction: 'up' | 'down') => reorderVaultCssSnippetPriority(activeVaultId, id, direction),
    [activeVaultId],
  );
  const handleDeleteSnippetFile = useCallback(
    (id: string) => deleteVaultCssSnippetFile(activeVaultId, id),
    [activeVaultId],
  );

  const handleImportFont = useCallback(
    async (fileName: string, data: ArrayBuffer, family?: string) => {
      const res = await fontEngine.importLocalFont({ vaultId: activeVaultId, fileName, data, family });
      setFontStatusMessage(
        res.ok && res.record
          ? `Font "${res.record.family}" disimpan ke ${res.record.file_path}.`
          : res.error || 'Gagal mengimpor berkas font.',
      );
    },
    [activeVaultId],
  );

  const handleRemoveFont = useCallback(
    async (fontId: string) => {
      await fontEngine.removeImportedFont(fontId, activeVaultId);
      setFontStatusMessage('Font dihapus dari bundel vault.');
    },
    [activeVaultId],
  );

  const handleCreateCustomPreset = useCallback(
    async (label: string) => {
      const created = await themeStudioService.createCustomThemePreset({ label }, activeVaultId);
      setStudioStatusMessage(`Preset kustom "${created.label}" disimpan ke .sidra/themes/${created.id}/theme.json.`);
    },
    [activeVaultId],
  );

  const handleDuplicateActivePreset = useCallback(async () => {
    const duplicated = await themeStudioService.duplicateThemePreset(appearance.presetId, undefined, activeVaultId);
    setStudioStatusMessage(`Preset diduplikasi menjadi "${duplicated.label}".`);
  }, [activeVaultId, appearance.presetId]);

  const handleDeleteCustomPreset = useCallback(
    async (id: string) => {
      await themeStudioService.deleteCustomThemePreset(id, activeVaultId);
      setStudioStatusMessage('Preset kustom dihapus.');
    },
    [activeVaultId],
  );

  const handleUpdateToken = useCallback(
    (key: string, value: string) => themeStudioService.updateLiveTokenOverride(key, value, activeVaultId),
    [activeVaultId],
  );

  const handleImportThemeJson = useCallback(
    async (rawJson: string) => {
      const res = await themeStudioService.importSidraThemeJson(rawJson, activeVaultId);
      setStudioStatusMessage(
        res.ok && res.theme ? `Tema "${res.theme.label}" berhasil diimpor.` : res.error || 'Impor .sidra-theme.json gagal.',
      );
    },
    [activeVaultId],
  );

  const handleSelectPreset = useCallback((presetId: ThemePresetId) => setPreset(presetId), [setPreset]);
  const handleSetColorblindPreview = useCallback(
    (colorblindPreview: ColorblindPreviewMode) => updateMotion({ colorblindPreview }),
    [updateMotion],
  );

  const handleReset = useCallback(() => {
    resetTheme();
    setCssDraft('');
    setRejectedRules([]);
    setFontStatusMessage(null);
    setStudioStatusMessage(null);
  }, [resetTheme]);

  return {
    theme,
    appearance,
    presets,
    activePreset,
    effectivePalette,
    tokenOverrides: userAppearance.token_overrides,
    customThemes: userAppearance.custom_themes,
    importedFonts: userAppearance.fonts.imported,
    snippetFiles: userAppearance.snippets.files,
    contrastMatrix,
    contrastReport,
    isLockedByAdmin: policyMeta.isLockedByAdmin,
    sourceLayer: policyMeta.sourceLayer,
    cssDraft,
    setCssDraft,
    rejectedRules,
    fontStatusMessage,
    studioStatusMessage,
    setMode,
    updateTypography,
    updateLayout,
    updateMotion,
    handleSelectPreset,
    handleAutoAdjustContrast,
    handleAutoFixMatrixContrast,
    handleApplyCss,
    handleSaveSnippetFile,
    handleToggleSnippetFile,
    handleReorderSnippetFile,
    handleDeleteSnippetFile,
    handleImportFont,
    handleRemoveFont,
    handleCreateCustomPreset,
    handleDuplicateActivePreset,
    handleDeleteCustomPreset,
    handleUpdateToken,
    handleSetColorblindPreview,
    handleExportThemeJson: () => themeStudioService.exportSidraThemeJson(appearance.presetId),
    handleImportThemeJson,
    handleReset,
  };
}
