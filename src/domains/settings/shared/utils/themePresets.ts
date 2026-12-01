/**
 * Universal 6 Theme Presets for DOM, CodeMirror/Prose, and Canvas2D (DOC-PLAN-008 / UI-STEP-01).
 * All colors are bare HSL triplets ("H S% L%") compatible with Tailwind HSL alpha utilities.
 */

import { getBrandConfig } from '@/global/config/brand.config';
import type { CustomThemeDefinition } from '@/domains/settings/shared/utils/sidraConfigV4.schema';

export type CanonicalThemePresetId =
  | 'sidra-midnight'
  | 'obsidian-oled'
  | 'daylight-paper'
  | 'warm-sepia'
  | 'nord-scholar'
  | 'high-contrast-aaa';

export type ThemePresetId = CanonicalThemePresetId | (string & {});

export interface ThemePresetPalette {
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  borderSubtle: string;
  borderStrong: string;
  input: string;
  ring: string;
  destructive: string;
  destructiveForeground: string;
  sidebarBackground: string;
  sidebarForeground: string;
  sidebarPrimary: string;
  sidebarPrimaryForeground: string;
  sidebarAccent: string;
  sidebarAccentForeground: string;
  sidebarBorder: string;
  sidebarRing: string;
  success: string;
  successSubtle: string;
  warning: string;
  warningSubtle: string;
  danger: string;
  dangerSubtle: string;
  info: string;
  infoSubtle: string;
  canvasBackground: string;
  surfaceElevated: string;
  surfaceOverlay: string;
  textSecondary: string;
  textMuted: string;
  textSubtle: string;
  nodeGlow: string;
  linkColor: string;
  folderNodeColor: string;
  fileNodeColor: string;
  nodeEvergreen: string;
  nodeLocked: string;
  edgeCitation: string;
  labelBg: string;
}

export interface ThemePresetDefinition {
  id: CanonicalThemePresetId;
  label: string;
  description: string;
  mode: 'dark' | 'light';
  isHighContrast?: boolean;
  colors: ThemePresetPalette;
  tokenOverrides?: Record<string, string>;
}

const SIDRA_MIDNIGHT_PRESET: ThemePresetDefinition = {
  id: 'sidra-midnight',
  label: `${getBrandConfig().name} Midnight`,
  description: 'Hutan obsidian gelap dengan aksen mint & sage Bidara yang tenang dan berketajaman tinggi.',
  mode: 'dark',
  colors: {
    primary: '141 44% 62%',
    primaryForeground: '154 21% 6%',
    accent: '150 36% 41%',
    accentForeground: '140 20% 96%',
    background: '154 21% 7%',
    foreground: '140 20% 94%',
    card: '150 18% 9%',
    cardForeground: '140 20% 94%',
    popover: '147 20% 11%',
    popoverForeground: '140 20% 94%',
    secondary: '150 19% 14%',
    secondaryForeground: '140 20% 94%',
    muted: '150 16% 16%',
    mutedForeground: '143 13% 65%',
    border: '153 19% 18%',
    borderSubtle: '152 18% 13%',
    borderStrong: '150 18% 28%',
    input: '153 19% 18%',
    ring: '141 44% 62%',
    destructive: '0 72% 55%',
    destructiveForeground: '0 0% 98%',
    sidebarBackground: '152 20% 8%',
    sidebarForeground: '140 18% 91%',
    sidebarPrimary: '141 44% 62%',
    sidebarPrimaryForeground: '154 21% 6%',
    sidebarAccent: '150 19% 14%',
    sidebarAccentForeground: '140 18% 91%',
    sidebarBorder: '152 18% 14%',
    sidebarRing: '141 44% 62%',
    success: '142 52% 52%',
    successSubtle: '150 40% 14%',
    warning: '41 71% 58%',
    warningSubtle: '41 45% 15%',
    danger: '0 78% 62%',
    dangerSubtle: '0 55% 16%',
    info: '196 76% 60%',
    infoSubtle: '196 45% 15%',
    canvasBackground: '152 20% 6%',
    surfaceElevated: '147 20% 11%',
    surfaceOverlay: '148 20% 12%',
    textSecondary: '142 14% 82%',
    textMuted: '143 13% 65%',
    textSubtle: '145 10% 52%',
    nodeGlow: '141 44% 62%',
    linkColor: '150 36% 41%',
    folderNodeColor: '41 71% 62%',
    fileNodeColor: '141 44% 62%',
    nodeEvergreen: '142 52% 52%',
    nodeLocked: '41 71% 58%',
    edgeCitation: '196 76% 60%',
    labelBg: '150 18% 10%',
  },
};

const OBSIDIAN_OLED_PRESET: ThemePresetDefinition = {
  id: 'obsidian-oled',
  label: 'Obsidian OLED',
  description: 'Hitam murni kontras tinggi untuk layar OLED dengan simpul graf berpendar.',
  mode: 'dark',
  colors: {
    ...SIDRA_MIDNIGHT_PRESET.colors,
    background: '0 0% 2%',
    foreground: '0 0% 96%',
    card: '0 0% 5%',
    cardForeground: '0 0% 96%',
    popover: '0 0% 6%',
    popoverForeground: '0 0% 96%',
    secondary: '0 0% 10%',
    secondaryForeground: '0 0% 96%',
    muted: '0 0% 11%',
    mutedForeground: '0 0% 68%',
    border: '0 0% 16%',
    borderSubtle: '0 0% 11%',
    borderStrong: '0 0% 28%',
    input: '0 0% 16%',
    sidebarBackground: '0 0% 4%',
    sidebarForeground: '0 0% 93%',
    sidebarAccent: '0 0% 10%',
    sidebarAccentForeground: '0 0% 93%',
    sidebarBorder: '0 0% 13%',
    canvasBackground: '0 0% 3%',
    surfaceElevated: '0 0% 8%',
    surfaceOverlay: '0 0% 9%',
    textSecondary: '0 0% 84%',
    textMuted: '0 0% 68%',
    textSubtle: '0 0% 54%',
    labelBg: '0 0% 7%',
  },
};

const DAYLIGHT_PAPER_PRESET: ThemePresetDefinition = {
  id: 'daylight-paper',
  label: 'Daylight Paper',
  description: 'Kertas botani gading hangat dengan tinta hijau hutan tua berketajaman tinggi.',
  mode: 'light',
  colors: {
    primary: '150 41% 31%',
    primaryForeground: '38 44% 97%',
    accent: '150 36% 41%',
    accentForeground: '38 44% 97%',
    background: '39 39% 93%',
    foreground: '150 37% 17%',
    card: '38 44% 96%',
    cardForeground: '150 37% 17%',
    popover: '38 44% 96%',
    popoverForeground: '150 37% 17%',
    secondary: '38 30% 89%',
    secondaryForeground: '150 35% 18%',
    muted: '38 26% 88%',
    mutedForeground: '149 13% 34%',
    border: '38 24% 81%',
    borderSubtle: '38 24% 87%',
    borderStrong: '38 20% 66%',
    input: '38 24% 81%',
    ring: '150 41% 31%',
    destructive: '0 72% 46%',
    destructiveForeground: '0 0% 100%',
    sidebarBackground: '38 32% 91%',
    sidebarForeground: '150 35% 18%',
    sidebarPrimary: '150 41% 31%',
    sidebarPrimaryForeground: '38 44% 97%',
    sidebarAccent: '38 28% 86%',
    sidebarAccentForeground: '150 35% 18%',
    sidebarBorder: '38 22% 83%',
    sidebarRing: '150 41% 31%',
    success: '150 52% 31%',
    successSubtle: '145 45% 91%',
    warning: '38 72% 38%',
    warningSubtle: '40 80% 91%',
    danger: '0 72% 46%',
    dangerSubtle: '0 85% 94%',
    info: '198 70% 38%',
    infoSubtle: '198 70% 93%',
    canvasBackground: '39 34% 92%',
    surfaceElevated: '38 44% 98%',
    surfaceOverlay: '38 44% 98%',
    textSecondary: '150 24% 25%',
    textMuted: '149 13% 34%',
    textSubtle: '148 10% 45%',
    nodeGlow: '150 36% 41%',
    linkColor: '150 41% 31%',
    folderNodeColor: '39 64% 44%',
    fileNodeColor: '150 41% 31%',
    nodeEvergreen: '150 52% 33%',
    nodeLocked: '38 72% 40%',
    edgeCitation: '198 70% 38%',
    labelBg: '38 44% 96%',
  },
};

const WARM_SEPIA_PRESET: ThemePresetDefinition = {
  id: 'warm-sepia',
  label: 'Warm Sepia',
  description: 'Nuansa perkamen krem hangat yang ramah mata untuk membaca dan menyusun riset.',
  mode: 'light',
  colors: {
    ...DAYLIGHT_PAPER_PRESET.colors,
    primary: '24 74% 39%',
    primaryForeground: '40 40% 98%',
    accent: '28 78% 46%',
    accentForeground: '40 40% 98%',
    background: '38 35% 94%',
    foreground: '28 32% 14%',
    card: '38 40% 97%',
    cardForeground: '28 32% 14%',
    popover: '38 40% 97%',
    popoverForeground: '28 32% 14%',
    secondary: '36 26% 88%',
    secondaryForeground: '28 32% 16%',
    muted: '36 24% 89%',
    mutedForeground: '28 18% 36%',
    border: '35 22% 80%',
    borderSubtle: '35 22% 86%',
    borderStrong: '32 24% 64%',
    input: '35 22% 80%',
    ring: '24 74% 39%',
    sidebarBackground: '38 32% 91%',
    sidebarForeground: '28 32% 16%',
    sidebarPrimary: '24 74% 39%',
    sidebarAccent: '36 26% 85%',
    sidebarAccentForeground: '28 32% 16%',
    sidebarBorder: '35 22% 82%',
    canvasBackground: '38 34% 93%',
    surfaceElevated: '38 42% 98%',
    surfaceOverlay: '38 42% 98%',
    textSecondary: '28 24% 25%',
    textMuted: '28 18% 36%',
    textSubtle: '28 14% 46%',
    nodeGlow: '28 78% 46%',
    linkColor: '24 74% 39%',
    folderNodeColor: '36 86% 42%',
    fileNodeColor: '24 74% 39%',
    labelBg: '38 40% 97%',
  },
};

const NORD_SCHOLAR_PRESET: ThemePresetDefinition = {
  id: 'nord-scholar',
  label: 'Nord Scholar',
  description: 'Palet slate Nordik dingin bernuansa editorial dan fokus kode.',
  mode: 'dark',
  colors: {
    ...SIDRA_MIDNIGHT_PRESET.colors,
    primary: '193 65% 62%',
    primaryForeground: '220 20% 10%',
    accent: '210 70% 68%',
    accentForeground: '220 20% 10%',
    background: '220 18% 12%',
    foreground: '218 27% 93%',
    card: '220 17% 15%',
    cardForeground: '218 27% 93%',
    popover: '220 17% 16%',
    popoverForeground: '218 27% 93%',
    secondary: '220 16% 20%',
    secondaryForeground: '218 27% 93%',
    muted: '220 16% 21%',
    mutedForeground: '219 16% 72%',
    border: '220 16% 25%',
    borderSubtle: '220 16% 20%',
    borderStrong: '220 18% 36%',
    input: '220 16% 25%',
    ring: '193 65% 62%',
    sidebarBackground: '220 18% 14%',
    sidebarForeground: '218 27% 91%',
    sidebarPrimary: '193 65% 62%',
    sidebarAccent: '220 16% 20%',
    sidebarAccentForeground: '218 27% 91%',
    sidebarBorder: '220 16% 22%',
    sidebarRing: '193 65% 62%',
    canvasBackground: '220 18% 11%',
    surfaceElevated: '220 17% 18%',
    surfaceOverlay: '220 17% 19%',
    textSecondary: '218 22% 84%',
    textMuted: '219 16% 72%',
    textSubtle: '219 12% 58%',
    nodeGlow: '193 65% 62%',
    linkColor: '193 65% 62%',
    folderNodeColor: '40 85% 62%',
    fileNodeColor: '210 70% 68%',
    labelBg: '220 17% 15%',
  },
};

const HIGH_CONTRAST_AAA_PRESET: ThemePresetDefinition = {
  id: 'high-contrast-aaa',
  label: 'High Contrast AAA',
  description: 'Aksesibilitas rasio kontras >= 7:1 tanpa blur transparan dengan border tegas.',
  mode: 'dark',
  isHighContrast: true,
  colors: {
    primary: '205 100% 68%',
    primaryForeground: '0 0% 2%',
    accent: '52 100% 62%',
    accentForeground: '0 0% 2%',
    background: '0 0% 2%',
    foreground: '0 0% 100%',
    card: '0 0% 6%',
    cardForeground: '0 0% 100%',
    popover: '0 0% 6%',
    popoverForeground: '0 0% 100%',
    secondary: '0 0% 12%',
    secondaryForeground: '0 0% 100%',
    muted: '0 0% 14%',
    mutedForeground: '0 0% 82%',
    border: '0 0% 48%',
    borderSubtle: '0 0% 34%',
    borderStrong: '0 0% 85%',
    input: '0 0% 48%',
    ring: '52 100% 62%',
    destructive: '0 92% 66%',
    destructiveForeground: '0 0% 2%',
    sidebarBackground: '0 0% 4%',
    sidebarForeground: '0 0% 100%',
    sidebarPrimary: '205 100% 68%',
    sidebarPrimaryForeground: '0 0% 2%',
    sidebarAccent: '0 0% 14%',
    sidebarAccentForeground: '0 0% 100%',
    sidebarBorder: '0 0% 44%',
    sidebarRing: '52 100% 62%',
    success: '142 85% 58%',
    successSubtle: '142 50% 14%',
    warning: '48 100% 58%',
    warningSubtle: '48 60% 14%',
    danger: '0 92% 66%',
    dangerSubtle: '0 60% 16%',
    info: '205 100% 68%',
    infoSubtle: '205 60% 16%',
    canvasBackground: '0 0% 0%',
    surfaceElevated: '0 0% 9%',
    surfaceOverlay: '0 0% 10%',
    textSecondary: '0 0% 92%',
    textMuted: '0 0% 84%',
    textSubtle: '0 0% 74%',
    nodeGlow: '52 100% 62%',
    linkColor: '205 100% 68%',
    folderNodeColor: '52 100% 62%',
    fileNodeColor: '205 100% 68%',
    nodeEvergreen: '142 85% 58%',
    nodeLocked: '48 100% 58%',
    edgeCitation: '205 100% 68%',
    labelBg: '0 0% 4%',
  },
};

export const THEME_PRESET_LIST: ThemePresetDefinition[] = [
  SIDRA_MIDNIGHT_PRESET,
  OBSIDIAN_OLED_PRESET,
  DAYLIGHT_PAPER_PRESET,
  WARM_SEPIA_PRESET,
  NORD_SCHOLAR_PRESET,
  HIGH_CONTRAST_AAA_PRESET,
];

export const THEME_PRESETS: Record<CanonicalThemePresetId, ThemePresetDefinition> = {
  'sidra-midnight': SIDRA_MIDNIGHT_PRESET,
  'obsidian-oled': OBSIDIAN_OLED_PRESET,
  'daylight-paper': DAYLIGHT_PAPER_PRESET,
  'warm-sepia': WARM_SEPIA_PRESET,
  'nord-scholar': NORD_SCHOLAR_PRESET,
  'high-contrast-aaa': HIGH_CONTRAST_AAA_PRESET,
};

/** Resolves any canonical or custom preset ID with dynamic brand label on midnight default. */
export function resolveThemePreset(
  id?: string,
  customThemes?: readonly CustomThemeDefinition[],
): ThemePresetDefinition {
  if (id && customThemes?.length) {
    const custom = customThemes.find((t) => t.id === id);
    if (custom) {
      const base =
        custom.base_preset in THEME_PRESETS
          ? THEME_PRESETS[custom.base_preset as CanonicalThemePresetId]
          : SIDRA_MIDNIGHT_PRESET;
      return {
        id: custom.id as CanonicalThemePresetId,
        label: custom.label,
        description: custom.description || `Custom preset (${base.label})`,
        mode: custom.mode,
        isHighContrast: custom.id.includes('high-contrast') || base.isHighContrast,
        colors: {
          ...base.colors,
          ...(custom.colors as Partial<ThemePresetPalette>),
        },
        tokenOverrides: custom.token_overrides,
      };
    }
  }

  const normalizedId =
    id === 'obsidian_dark'
      ? 'sidra-midnight'
      : id === 'calm_daylight'
        ? 'daylight-paper'
        : id === 'high_contrast_scholar'
          ? 'high-contrast-aaa'
          : id;

  const preset =
    normalizedId && normalizedId in THEME_PRESETS
      ? THEME_PRESETS[normalizedId as CanonicalThemePresetId]
      : SIDRA_MIDNIGHT_PRESET;

  if (preset.id === 'sidra-midnight') {
    return {
      ...preset,
      label: `${getBrandConfig().name} Midnight`,
    };
  }
  return preset;
}
