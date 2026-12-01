/**
 * Theme Store - Reactive view projection for DOM, Tailwind, Prose, and Canvas2D tokens (`--sidra-*`),
 * synchronized cleanly with `UnifiedConfigEngine` (zero split-brain `app-theme` storage, ADR-0019).
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { SIDRA_STORAGE_KEYS } from '@/global/utils/storageKeyMigrator';
import {
  resolveThemePreset,
  type ThemePresetId,
} from '@/domains/settings/shared/utils/themePresets';
import type { CustomThemeDefinition } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import {
  unifiedConfigEngine,
  type ThemeBridgePayload,
} from '@/domains/settings/shared/api/UnifiedConfigEngine';
import { fontEngine } from '@/domains/settings/shared/api/FontEngine';
import {
  getCachedCombinedVaultCss,
  injectScopedCssIntoDOM,
  tokenizeAndSanitizeCss,
} from '@/domains/settings/shared/utils/cssTokenizerSanitizer';
import { setStoredLoaderStyle, type SidraLoaderStyle } from '@/global/utils/sidraLottieRuntime';

export interface ThemeColors {
  primary: string;
  accent: string;
  background: string;
  foreground: string;
  nodeGlow: string;
  linkColor: string;
  canvasBackground: string;
  folderNodeColor: string;
  fileNodeColor: string;
}

export interface PhysicsSettings {
  chargeStrength: number;
  linkDistance: number;
  velocityDecay: number;
  alphaDecay: number;
}

export interface Theme {
  colors: ThemeColors;
  physics: PhysicsSettings;
}

export type AppearanceMode = 'system' | 'light' | 'dark';
export type AppearanceDensity = 'compact' | 'comfortable' | 'spacious';
export type AppearanceRadiusPreset = 'sharp' | 'subtle' | 'rounded' | 'soft';
export type ColorblindPreviewMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export interface AppearanceTypographyConfig {
  uiFont: string;
  proseFont: string;
  headingFont: string;
  monoFont: string;
  graphFont: string;
  displayFont: string;
  uiScale: number;
  proseSize: number;
  lineHeight: number;
  letterSpacing: number;
  readableWidth: number;
}

export interface AppearanceLayoutConfig {
  density: AppearanceDensity;
  radiusPreset: AppearanceRadiusPreset;
  showStatusBar: boolean;
  ribbonPosition: 'left' | 'right';
}

export interface AppearanceMotionConfig {
  reducedMotion: boolean;
  glassEffects: boolean;
  colorblindPreview: ColorblindPreviewMode;
  loaderStyle: SidraLoaderStyle;
}

export interface AppearanceConfig {
  presetId: ThemePresetId;
  mode: AppearanceMode;
  typography: AppearanceTypographyConfig;
  layout: AppearanceLayoutConfig;
  motion: AppearanceMotionConfig;
  tokenOverrides?: Record<string, string>;
  customThemes?: CustomThemeDefinition[];
}

export const DEFAULT_APPEARANCE_CONFIG: AppearanceConfig = {
  presetId: 'sidra-midnight',
  mode: 'dark',
  typography: {
    uiFont: 'Plus Jakarta Sans',
    proseFont: 'Inter',
    headingFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    graphFont: 'Inter',
    displayFont: 'Plus Jakarta Sans',
    uiScale: 1,
    proseSize: 16,
    lineHeight: 1.65,
    letterSpacing: 0,
    readableWidth: 68,
  },
  layout: {
    density: 'comfortable',
    radiusPreset: 'rounded',
    showStatusBar: true,
    ribbonPosition: 'left',
  },
  motion: {
    reducedMotion: false,
    glassEffects: true,
    colorblindPreview: 'none',
    loaderStyle: 'lottie',
  },
};

export const defaultTheme: Theme = {
  colors: {
    primary: '141 44% 62%',
    accent: '150 36% 41%',
    background: '154 21% 7%',
    foreground: '140 20% 94%',
    nodeGlow: '141 44% 62%',
    linkColor: '150 36% 41%',
    canvasBackground: '152 20% 6%',
    folderNodeColor: '41 71% 62%',
    fileNodeColor: '141 44% 62%',
  },
  physics: {
    chargeStrength: -300,
    linkDistance: 100,
    velocityDecay: 0.3,
    alphaDecay: 0.02,
  },
};

export const SCOPED_CSS_STYLE_ID = SIDRA_STORAGE_KEYS.SCOPED_CSS_STYLE_ID;

const RADIUS_VALUES: Record<AppearanceRadiusPreset, { sm: string; md: string; lg: string; panel: string }> = {
  sharp: { sm: '0px', md: '0px', lg: '0px', panel: '0px' },
  subtle: { sm: '0.125rem', md: '0.25rem', lg: '0.375rem', panel: '0.375rem' },
  rounded: { sm: '0.25rem', md: '0.5rem', lg: '0.75rem', panel: '0.75rem' },
  soft: { sm: '0.375rem', md: '0.75rem', lg: '1rem', panel: '1rem' },
};

const DENSITY_VALUES: Record<
  AppearanceDensity,
  { rowSm: string; rowMd: string; tabH: string; statusH: string; panelPad: string; cardPad: string; gap: string }
> = {
  compact: {
    rowSm: '1.5rem',
    rowMd: '1.875rem',
    tabH: '1.875rem',
    statusH: '1.375rem',
    panelPad: '0.5rem',
    cardPad: '0.75rem',
    gap: '0.375rem',
  },
  comfortable: {
    rowSm: '1.75rem',
    rowMd: '2.25rem',
    tabH: '2.25rem',
    statusH: '1.5rem',
    panelPad: '0.75rem',
    cardPad: '1rem',
    gap: '0.5rem',
  },
  spacious: {
    rowSm: '2rem',
    rowMd: '2.625rem',
    tabH: '2.5rem',
    statusH: '1.75rem',
    panelPad: '1rem',
    cardPad: '1.25rem',
    gap: '0.75rem',
  },
};

const FONT_STACK_FALLBACKS = {
  ui: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  prose: 'Georgia, Cambria, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
};

function buildFontStack(preferred: string, kind: 'ui' | 'prose' | 'mono'): string {
  const clean = preferred.trim();
  if (!clean || clean.toLowerCase() === 'system' || clean.toLowerCase() === 'system mono') {
    return FONT_STACK_FALLBACKS[kind];
  }
  return `"${clean.replace(/"/g, '')}", ${FONT_STACK_FALLBACKS[kind]}`;
}

/**
 * Sanitizes user CSS snippets and scopes every rule under `.sidra-themed-root`
 * via the AST tokenizer parser (allowing @media/@container/@supports, ADR-0020).
 */
export function sanitizeScopedCssSnippet(rawCss: string): {
  sanitizedCss: string;
  rejectedRules: string[];
} {
  const { sanitizedCss, rejectedRules } = tokenizeAndSanitizeCss(rawCss);
  return { sanitizedCss, rejectedRules };
}

function toHslCss(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('rgb(') ||
    trimmed.startsWith('rgba(') ||
    trimmed.startsWith('hsl(') ||
    trimmed.startsWith('var(')
  ) {
    return trimmed;
  }
  return /^\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%/.test(trimmed) ? `hsl(${trimmed})` : trimmed;
}

function resolveOverrideCssVar(rawKey: string): string | null {
  if (rawKey.startsWith('--sidra-')) return rawKey;
  if (rawKey.startsWith('chrome.')) {
    return `--sidra-chrome-${rawKey.slice('chrome.'.length).replace(/[._]/g, '-')}`;
  }
  if (rawKey.startsWith('tier1.')) {
    return `--sidra-${rawKey.slice('tier1.'.length).replace(/[._]/g, '-')}`;
  }
  return null;
}

function resolveEffectiveMode(mode: AppearanceMode, presetMode: 'dark' | 'light'): 'dark' | 'light' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return presetMode;
}

// Apply 3-tier `--sidra-*` tokens across Tailwind, Prose/Editor, Chrome, and Canvas2D
export const applyThemeToDOM = (
  theme: Theme,
  appearance: AppearanceConfig = DEFAULT_APPEARANCE_CONFIG,
) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.add(SIDRA_STORAGE_KEYS.CSS_THEMED_ROOT_CLASS);

  const preset = resolveThemePreset(appearance.presetId, appearance.customThemes);
  const p = preset.colors;
  const effectiveMode = resolveEffectiveMode(appearance.mode, preset.mode);
  root.classList.toggle('dark', effectiveMode === 'dark');
  root.classList.toggle('light', effectiveMode === 'light');
  root.setAttribute('data-theme', preset.id);
  root.setAttribute('data-density', appearance.layout.density);
  root.setAttribute('data-colorblind-preview', appearance.motion.colorblindPreview ?? 'none');

  const osReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedMotion = appearance.motion.reducedMotion || osReducedMotion;
  root.setAttribute('data-motion', reducedMotion ? 'reduced' : 'normal');
  setStoredLoaderStyle(appearance.motion.loaderStyle ?? 'lottie');

  const tailwindVars: Array<[string, string]> = [
    ['--primary', theme.colors.primary],
    ['--primary-foreground', p.primaryForeground],
    ['--accent', theme.colors.accent],
    ['--accent-foreground', p.accentForeground],
    ['--background', theme.colors.background],
    ['--foreground', theme.colors.foreground],
    ['--card', p.card],
    ['--card-foreground', p.cardForeground],
    ['--popover', p.popover],
    ['--popover-foreground', p.popoverForeground],
    ['--secondary', p.secondary],
    ['--secondary-foreground', p.secondaryForeground],
    ['--muted', p.muted],
    ['--muted-foreground', p.mutedForeground],
    ['--border', p.border],
    ['--input', p.input],
    ['--ring', theme.colors.primary],
    ['--destructive', p.destructive],
    ['--destructive-foreground', p.destructiveForeground],
    ['--sidebar-background', p.sidebarBackground],
    ['--sidebar-foreground', p.sidebarForeground],
    ['--sidebar-primary', theme.colors.primary],
    ['--sidebar-primary-foreground', p.sidebarPrimaryForeground],
    ['--sidebar-accent', p.sidebarAccent],
    ['--sidebar-accent-foreground', p.sidebarAccentForeground],
    ['--sidebar-border', p.sidebarBorder],
    ['--sidebar-ring', theme.colors.primary],
    ['--node-glow', theme.colors.nodeGlow],
    ['--graph-bg', theme.colors.canvasBackground],
    ['--canvas-bg', theme.colors.canvasBackground],
    ['--folder-node', theme.colors.folderNodeColor],
    ['--file-node', theme.colors.fileNodeColor],
  ];
  for (const [key, value] of tailwindVars) {
    root.style.setProperty(key, value);
  }

  const radius = RADIUS_VALUES[appearance.layout.radiusPreset];
  const density = DENSITY_VALUES[appearance.layout.density];
  const uiScale = Math.min(1.5, Math.max(0.75, appearance.typography.uiScale));
  const proseSize = Math.min(32, Math.max(10, appearance.typography.proseSize));
  const glassBlur = preset.isHighContrast || !appearance.motion.glassEffects ? '0px' : '12px';
  const headingFont = appearance.typography.headingFont || appearance.typography.displayFont || 'Plus Jakarta Sans';
  const graphFont = appearance.typography.graphFont || appearance.typography.uiFont || 'Inter';

  root.style.setProperty('--radius', radius.md);

  const universalTokens: Array<[string, string]> = [
    // Tier 1: Surfaces, Text, Borders, Status & 5 Font Slots
    ['--sidra-bg-canvas', toHslCss(theme.colors.canvasBackground)],
    ['--sidra-bg-base', toHslCss(theme.colors.background)],
    ['--sidra-bg-surface', toHslCss(p.card)],
    ['--sidra-surface', toHslCss(theme.colors.background)],
    ['--sidra-bg-elevated', toHslCss(p.surfaceElevated)],
    ['--sidra-bg-muted', toHslCss(p.muted)],
    ['--sidra-bg-sidebar', toHslCss(p.sidebarBackground)],
    ['--sidra-bg-overlay', toHslCss(p.surfaceOverlay)],
    ['--sidra-glass-blur', glassBlur],
    ['--sidra-text-primary', toHslCss(theme.colors.foreground)],
    ['--sidra-text-secondary', toHslCss(p.textSecondary)],
    ['--sidra-text-muted', toHslCss(p.textMuted)],
    ['--sidra-text-subtle', toHslCss(p.textSubtle)],
    ['--sidra-text-on-primary', toHslCss(p.primaryForeground)],
    ['--sidra-border-subtle', toHslCss(p.borderSubtle)],
    ['--sidra-border-default', toHslCss(p.border)],
    ['--sidra-border-strong', toHslCss(p.borderStrong)],
    ['--sidra-ring-focus', toHslCss(theme.colors.primary)],
    ['--sidra-border-width', preset.isHighContrast ? '2px' : '1px'],
    ['--sidra-primary', toHslCss(theme.colors.primary)],
    ['--sidra-accent', toHslCss(theme.colors.accent)],
    ['--sidra-success', toHslCss(p.success)],
    ['--sidra-success-subtle', toHslCss(p.successSubtle)],
    ['--sidra-warning', toHslCss(p.warning)],
    ['--sidra-warning-subtle', toHslCss(p.warningSubtle)],
    ['--sidra-danger', toHslCss(p.danger)],
    ['--sidra-danger-subtle', toHslCss(p.dangerSubtle)],
    ['--sidra-info', toHslCss(p.info)],
    ['--sidra-info-subtle', toHslCss(p.infoSubtle)],
    ['--sidra-font-ui', buildFontStack(appearance.typography.uiFont, 'ui')],
    ['--sidra-font-sans', buildFontStack(appearance.typography.uiFont, 'ui')],
    ['--sidra-font-prose', buildFontStack(appearance.typography.proseFont, 'prose')],
    ['--sidra-font-heading', buildFontStack(headingFont, 'ui')],
    ['--sidra-font-display', buildFontStack(headingFont, 'ui')],
    ['--sidra-font-mono', buildFontStack(appearance.typography.monoFont, 'mono')],
    ['--sidra-font-graph', buildFontStack(graphFont, 'ui')],
    ['--sidra-ui-scale', String(uiScale)],
    ['--sidra-prose-size', `${proseSize}px`],
    ['--sidra-prose-line-height', String(appearance.typography.lineHeight)],
    ['--sidra-prose-letter-spacing', `${appearance.typography.letterSpacing}em`],
    ['--sidra-prose-max-width', `${appearance.typography.readableWidth}ch`],
    ['--sidra-density', appearance.layout.density],
    ['--sidra-row-h-sm', density.rowSm],
    ['--sidra-row-h-md', density.rowMd],
    ['--sidra-tab-h', density.tabH],
    ['--sidra-statusbar-h', density.statusH],
    ['--sidra-panel-pad', density.panelPad],
    ['--sidra-card-pad', density.cardPad],
    ['--sidra-gap-unit', density.gap],
    ['--sidra-radius-sm', radius.sm],
    ['--sidra-radius-md', radius.md],
    ['--sidra-radius-lg', radius.lg],
    ['--sidra-radius-panel', radius.panel],
    ['--sidra-motion-scale', reducedMotion ? '0' : '1'],

    // Tier 2: Granular Chrome & Canvas2D Surface Tokens
    ['--sidra-chrome-topbar-bg', toHslCss(p.sidebarBackground)],
    ['--sidra-chrome-topbar-fg', toHslCss(theme.colors.foreground)],
    ['--sidra-chrome-topbar-border', toHslCss(p.borderSubtle)],
    ['--sidra-chrome-ribbon-bg', toHslCss(p.sidebarBackground)],
    ['--sidra-chrome-ribbon-fg', toHslCss(p.textMuted)],
    ['--sidra-chrome-ribbon-active', toHslCss(theme.colors.primary)],
    ['--sidra-chrome-sidebar-bg', toHslCss(p.sidebarBackground)],
    ['--sidra-chrome-sidebar-fg', toHslCss(p.sidebarForeground)],
    ['--sidra-chrome-sidebar-border', toHslCss(p.sidebarBorder)],
    ['--sidra-chrome-tabstrip-bg', toHslCss(theme.colors.background)],
    ['--sidra-chrome-tab-active-bg', toHslCss(p.card)],
    ['--sidra-chrome-tab-active-fg', toHslCss(theme.colors.foreground)],
    ['--sidra-chrome-tab-inactive-fg', toHslCss(p.textMuted)],
    ['--sidra-chrome-editor-bg', toHslCss(theme.colors.background)],
    ['--sidra-chrome-editor-fg', toHslCss(theme.colors.foreground)],
    ['--sidra-chrome-editor-gutter-fg', toHslCss(p.textSubtle)],
    ['--sidra-chrome-editor-selection', `hsl(${theme.colors.primary} / 0.22)`],
    ['--sidra-chrome-statusbar-bg', toHslCss(p.sidebarBackground)],
    ['--sidra-chrome-statusbar-fg', toHslCss(p.textMuted)],
    ['--sidra-chrome-statusbar-border', toHslCss(p.borderSubtle)],
    ['--sidra-graph-node-file', toHslCss(theme.colors.fileNodeColor)],
    ['--sidra-node-file', toHslCss(theme.colors.fileNodeColor)],
    ['--sidra-graph-node-folder', toHslCss(theme.colors.folderNodeColor)],
    ['--sidra-node-folder', toHslCss(theme.colors.folderNodeColor)],
    ['--sidra-graph-node-evergreen', toHslCss(p.nodeEvergreen)],
    ['--sidra-graph-node-locked', toHslCss(p.nodeLocked)],
    ['--sidra-graph-edge-default', toHslCss(theme.colors.linkColor)],
    ['--sidra-edge-default', toHslCss(theme.colors.linkColor)],
    ['--sidra-graph-edge-citation', toHslCss(p.edgeCitation)],
    ['--sidra-graph-glow', toHslCss(theme.colors.nodeGlow)],
    ['--sidra-graph-label-bg', toHslCss(p.labelBg)],
  ];

  for (const [tokenName, tokenValue] of universalTokens) {
    root.style.setProperty(tokenName, tokenValue);
  }

  // Tier 3 / Explicit token overrides from preset or vault config
  const mergedOverrides = {
    ...(preset.tokenOverrides ?? {}),
    ...(appearance.tokenOverrides ?? {}),
  };
  for (const [rawKey, rawVal] of Object.entries(mergedOverrides)) {
    if (typeof rawVal !== 'string' || !rawVal.trim()) continue;
    const cssVar = resolveOverrideCssVar(rawKey);
    if (cssVar) {
      root.style.setProperty(cssVar, toHslCss(rawVal));
    }
  }
};

export function applyScopedCssToDOM(rawCss: string): string[] {
  const combined = getCachedCombinedVaultCss(unifiedConfigEngine.getActiveVaultId(), rawCss);
  return injectScopedCssIntoDOM(combined).rejectedRules;
}

interface ThemeState {
  theme: Theme;
  appearance: AppearanceConfig;
  customCssSnippet: string;
  applyProjection: (payload: ThemeBridgePayload) => void;
  updateColor: (key: keyof ThemeColors, value: string) => void;
  updatePhysics: (key: keyof PhysicsSettings, value: number) => void;
  setPreset: (presetId: ThemePresetId) => void;
  setMode: (mode: AppearanceMode) => void;
  updateTypography: (patch: Partial<AppearanceTypographyConfig>) => void;
  updateLayout: (patch: Partial<AppearanceLayoutConfig>) => void;
  updateMotion: (patch: Partial<AppearanceMotionConfig>) => void;
  hydrateAppearanceOnBoot: () => void;
  setCustomCssSnippet: (rawCss: string) => { rejectedRules: string[] };
  resetTheme: () => void;
}

function cloneDefaultAppearance(): AppearanceConfig {
  return {
    ...DEFAULT_APPEARANCE_CONFIG,
    typography: { ...DEFAULT_APPEARANCE_CONFIG.typography },
    layout: { ...DEFAULT_APPEARANCE_CONFIG.layout },
    motion: { ...DEFAULT_APPEARANCE_CONFIG.motion },
  };
}

export const useThemeStore = create<ThemeState>()(
  devtools(
    (set, get) => ({
      theme: defaultTheme,
      appearance: cloneDefaultAppearance(),
      customCssSnippet: '',

      applyProjection: (payload) => {
        applyThemeToDOM(payload.theme, payload.appearance);
        applyScopedCssToDOM(payload.customCssSnippet);
        set(
          {
            theme: payload.theme,
            appearance: payload.appearance,
            customCssSnippet: payload.customCssSnippet,
          },
          false,
          'applyProjection',
        );
      },

      updateColor: (key, value) => {
        set(
          (state) => {
            const newTheme = {
              ...state.theme,
              colors: { ...state.theme.colors, [key]: value },
            };
            applyThemeToDOM(newTheme, state.appearance);
            return { theme: newTheme };
          },
          false,
          'updateColor',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({
            colorsPatch: { [key]: value },
          });
        }
      },

      updatePhysics: (key, value) => {
        set(
          (state) => ({
            theme: {
              ...state.theme,
              physics: { ...state.theme.physics, [key]: value },
            },
          }),
          false,
          'updatePhysics',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({
            physicsPatch: { [key]: value },
          });
        }
      },

      setPreset: (presetId) => {
        const current = get();
        const preset = resolveThemePreset(presetId, current.appearance.customThemes);
        const nextAppearance: AppearanceConfig = {
          ...current.appearance,
          presetId: preset.id,
          mode: preset.mode,
        };
        const nextTheme: Theme = {
          ...current.theme,
          colors: {
            primary: preset.colors.primary,
            accent: preset.colors.accent,
            background: preset.colors.background,
            foreground: preset.colors.foreground,
            nodeGlow: preset.colors.nodeGlow,
            linkColor: preset.colors.linkColor,
            canvasBackground: preset.colors.canvasBackground,
            folderNodeColor: preset.colors.folderNodeColor,
            fileNodeColor: preset.colors.fileNodeColor,
          },
        };
        applyThemeToDOM(nextTheme, nextAppearance);
        set({ theme: nextTheme, appearance: nextAppearance }, false, 'setPreset');
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({
            presetId: preset.id,
            clearCoreColorOverrides: true,
          });
        }
      },

      setMode: (mode) => {
        set(
          (state) => {
            const nextAppearance: AppearanceConfig = { ...state.appearance, mode };
            applyThemeToDOM(state.theme, nextAppearance);
            return { appearance: nextAppearance };
          },
          false,
          'setMode',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({ mode });
        }
      },

      updateTypography: (patch) => {
        const syncedPatch: Partial<AppearanceTypographyConfig> = { ...patch };
        if (patch.headingFont !== undefined && patch.displayFont === undefined) {
          syncedPatch.displayFont = patch.headingFont;
        } else if (patch.displayFont !== undefined && patch.headingFont === undefined) {
          syncedPatch.headingFont = patch.displayFont;
        }
        set(
          (state) => {
            const nextAppearance: AppearanceConfig = {
              ...state.appearance,
              typography: { ...state.appearance.typography, ...syncedPatch },
            };
            applyThemeToDOM(state.theme, nextAppearance);
            return { appearance: nextAppearance };
          },
          false,
          'updateTypography',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({ typographyPatch: syncedPatch });
        }
        fontEngine.emitTypographyInvalidation({ reason: 'slot-updated' });
      },

      updateLayout: (patch) => {
        set(
          (state) => {
            const nextAppearance: AppearanceConfig = {
              ...state.appearance,
              layout: { ...state.appearance.layout, ...patch },
            };
            applyThemeToDOM(state.theme, nextAppearance);
            return { appearance: nextAppearance };
          },
          false,
          'updateLayout',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({ layoutPatch: patch });
        }
      },

      updateMotion: (patch) => {
        set(
          (state) => {
            const nextAppearance: AppearanceConfig = {
              ...state.appearance,
              motion: { ...state.appearance.motion, ...patch },
            };
            applyThemeToDOM(state.theme, nextAppearance);
            return { appearance: nextAppearance };
          },
          false,
          'updateMotion',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({ motionPatch: patch });
        }
      },

      hydrateAppearanceOnBoot: () => {
        unifiedConfigEngine.hydrateBootSync();
      },

      setCustomCssSnippet: (rawCss) => {
        const { sanitizedCss, rejectedRules } = sanitizeScopedCssSnippet(rawCss);
        applyScopedCssToDOM(sanitizedCss);
        set({ customCssSnippet: sanitizedCss }, false, 'setCustomCssSnippet');
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({ customCssSnippet: sanitizedCss });
        }
        return { rejectedRules };
      },

      resetTheme: () => {
        const nextAppearance = cloneDefaultAppearance();
        applyThemeToDOM(defaultTheme, nextAppearance);
        applyScopedCssToDOM('');
        set(
          { theme: defaultTheme, appearance: nextAppearance, customCssSnippet: '' },
          false,
          'resetTheme',
        );
        if (!unifiedConfigEngine.isProjecting) {
          unifiedConfigEngine.patchAppearanceFromThemeStore({ resetAllAppearance: true });
        }
      },
    }),
    { name: 'ThemeStore' },
  ),
);

unifiedConfigEngine.registerThemeBridge((payload) => {
  useThemeStore.getState().applyProjection(payload);
});

if (typeof window !== 'undefined') {
  unifiedConfigEngine.hydrateBootSync();
}
