/**
 * Theme Studio Panel (`#theme-studio`, <= 270 lines, pure JSX).
 * Provides Custom Theme Presets CRUD, `.sidra-theme.json` Import/Export triggers,
 * 3-Tier `--sidra-*` Token Editor, & delegates Matrix/Colorblind UI cleanly.
 */

import { useState, type ChangeEvent } from 'react';
import { Button } from '@/global/ui/button';
import { parseColorToRgb, parseHsl } from '@/global/utils/color-utils';
import type { ContrastMatrixReport } from '@/domains/settings/shared/api/ThemeStudioService';
import type { ColorblindPreviewMode } from '@/domains/settings/shared/stores/useThemeStore';
import type { CustomThemeDefinition } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import type { ThemePresetPalette } from '@/domains/settings/shared/utils/themePresets';
import { SettingsThemeMatrixAndColorblind } from '@/domains/settings/components/SettingsThemeMatrixAndColorblind';
import { cn } from '@/global/utils';
import { Check, Copy, Download, Palette, Plus, Trash2, Upload } from 'lucide-react';

export interface SettingsThemeStudioPanelProps {
  activeThemeId: string;
  effectivePalette: ThemePresetPalette;
  tokenOverrides: Record<string, string>;
  customThemes: readonly CustomThemeDefinition[];
  contrastMatrix: ContrastMatrixReport;
  colorblindPreview: ColorblindPreviewMode;
  studioStatusMessage: string | null;
  onSelectPreset: (id: string) => void;
  onCreateCustomPreset: (label: string) => Promise<void>;
  onDuplicateActivePreset: () => Promise<void>;
  onDeleteCustomPreset: (id: string) => Promise<void>;
  onUpdateToken: (key: string, value: string) => Promise<void>;
  onAutoFixContrast: () => Promise<void>;
  onSetColorblindPreview: (mode: ColorblindPreviewMode) => void;
  onExportThemeJson: () => string;
  onImportThemeJson: (rawJson: string) => Promise<void>;
}

const TIER1_TOKEN_FIELDS: Array<{ key: string; label: string; paletteKey: keyof ThemePresetPalette }> = [
  { key: 'core.background', label: 'Base Background', paletteKey: 'background' },
  { key: 'core.foreground', label: 'Primary Foreground', paletteKey: 'foreground' },
  { key: 'core.primary', label: 'Primary Accent', paletteKey: 'primary' },
  { key: 'core.accent', label: 'Secondary Accent', paletteKey: 'accent' },
  { key: 'tier1.bg-surface', label: 'Card Surface', paletteKey: 'card' },
  { key: 'tier1.text-muted', label: 'Muted Text', paletteKey: 'textMuted' },
  { key: 'chrome.sidebar_bg', label: 'Sidebar Dock', paletteKey: 'sidebarBackground' },
  { key: 'core.canvasBackground', label: 'Graph Canvas', paletteKey: 'canvasBackground' },
];

const TIER2_CHROME_FIELDS: Array<{ key: string; label: string; fallbackKey: keyof ThemePresetPalette }> = [
  { key: '--sidra-chrome-topbar-bg', label: 'TopBar Background', fallbackKey: 'sidebarBackground' },
  { key: '--sidra-chrome-ribbon-bg', label: 'Ribbon Background', fallbackKey: 'sidebarBackground' },
  { key: '--sidra-chrome-sidebar-bg', label: 'Sidebar Dock Background', fallbackKey: 'sidebarBackground' },
  { key: '--sidra-chrome-tabstrip-bg', label: 'Tab Strip Background', fallbackKey: 'background' },
  { key: '--sidra-chrome-editor-bg', label: 'Editor Surface', fallbackKey: 'background' },
  { key: '--sidra-chrome-statusbar-bg', label: 'Status Bar Background', fallbackKey: 'sidebarBackground' },
];

function colorToHexInput(rawColor: string): string {
  const rgb = parseColorToRgb(rawColor);
  if (!rgb) return '#76c893';
  return `#${[rgb.r, rgb.g, rgb.b].map((n) => Math.min(255, Math.max(0, n)).toString(16).padStart(2, '0')).join('')}`;
}

function hexToBareHsl(hex: string): string {
  const hsl = parseHsl(hex);
  return hsl ? `${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%` : hex;
}

export function SettingsThemeStudioPanel(props: SettingsThemeStudioPanelProps) {
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [activeTierTab, setActiveTierTab] = useState<'tier1' | 'tier2'>('tier1');
  const [exportedPreview, setExportedPreview] = useState<string | null>(null);

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await props.onImportThemeJson(await file.text());
    e.target.value = '';
  };

  const fields =
    activeTierTab === 'tier1'
      ? TIER1_TOKEN_FIELDS.map((f) => ({
          key: f.key,
          label: f.label,
          value: props.tokenOverrides[f.key] ?? props.effectivePalette[f.paletteKey],
        }))
      : TIER2_CHROME_FIELDS.map((f) => ({
          key: f.key,
          label: f.label,
          value: props.tokenOverrides[f.key] ?? props.effectivePalette[f.fallbackKey],
        }));

  return (
    <section id="theme-studio" className="rounded-lg border border-border bg-card/50 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-primary" />
          <div>
            <h2 className="sidra-text-sm font-semibold text-foreground">
              Theme Studio · 3-Tier Tokens & WCAG Matrix
            </h2>
            <p className="sidra-text-2xs text-muted-foreground">
              Custom presets ke .sidra/themes/, editor token --sidra-*, contrast auto-fix & colorblind preview.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setExportedPreview(props.onExportThemeJson())}
            className="h-7 sidra-text-xs gap-1"
          >
            <Download className="h-3 w-3" />
            Export .sidra-theme.json
          </Button>
          <label className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-border bg-background hover:bg-muted cursor-pointer sidra-text-xs font-medium">
            <Upload className="h-3 w-3" />
            <span>Import JSON</span>
            <input
              type="file"
              accept=".json,.sidra-theme.json"
              aria-label="Import Sidra Theme JSON"
              onChange={(e) => {
                void handleImportFile(e);
              }}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Custom Preset CRUD */}
      <div className="space-y-2.5 rounded-md border border-border/70 bg-background/50 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newPresetLabel}
            onChange={(e) => setNewPresetLabel(e.target.value)}
            placeholder="Nama Custom Theme Preset (mis. Midnight Emerald)"
            aria-label="New Custom Preset Name"
            className="flex-1 min-w-[180px] h-8 rounded-md border border-border bg-background px-2.5 sidra-text-xs"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              const label = newPresetLabel.trim() || 'Custom Scholar';
              setNewPresetLabel('');
              void props.onCreateCustomPreset(label);
            }}
            className="h-8 gap-1 sidra-text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Preset
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void props.onDuplicateActivePreset();
            }}
            className="h-8 gap-1 sidra-text-xs"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate Current
          </Button>
        </div>

        {props.customThemes.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {props.customThemes.map((custom) => {
              const selected = props.activeThemeId === custom.id;
              return (
                <div
                  key={custom.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-md border p-2',
                    selected ? 'border-primary bg-primary/10' : 'border-border bg-card',
                  )}
                >
                  <button
                    type="button"
                    data-custom-preset-id={custom.id}
                    onClick={() => props.onSelectPreset(custom.id)}
                    className="flex-1 text-left min-w-0 flex items-center gap-1.5"
                  >
                    {selected && <Check className="h-3 w-3 text-primary shrink-0" />}
                    <span className="sidra-text-xs font-medium truncate">{custom.label}</span>
                  </button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete custom preset ${custom.label}`}
                    onClick={() => {
                      void props.onDeleteCustomPreset(custom.id);
                    }}
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3-Tier Token Editor */}
      <div className="space-y-2.5">
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTierTab('tier1')}
            className={cn(
              'px-2.5 py-1 rounded sidra-text-xs font-medium',
              activeTierTab === 'tier1' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            Tier 1 · Core Palette
          </button>
          <button
            type="button"
            onClick={() => setActiveTierTab('tier2')}
            className={cn(
              'px-2.5 py-1 rounded sidra-text-xs font-medium',
              activeTierTab === 'tier2' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
            )}
          >
            Tier 2 · Chrome Surfaces
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {fields.map((field) => (
            <div
              key={field.key}
              className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5"
            >
              <span className="sidra-text-xs text-foreground truncate">{field.label}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="color"
                  aria-label={`${field.label} color picker`}
                  value={colorToHexInput(field.value)}
                  onChange={(e) => {
                    void props.onUpdateToken(field.key, hexToBareHsl(e.target.value));
                  }}
                  className="h-6 w-7 cursor-pointer rounded border border-border bg-transparent p-0"
                />
                <input
                  type="text"
                  aria-label={`${field.label} HSL token`}
                  value={field.value}
                  onChange={(e) => {
                    void props.onUpdateToken(field.key, e.target.value);
                  }}
                  className="w-28 h-6 rounded border border-border bg-card px-1.5 font-mono sidra-text-2xs"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <SettingsThemeMatrixAndColorblind
        contrastMatrix={props.contrastMatrix}
        colorblindPreview={props.colorblindPreview}
        exportedPreview={exportedPreview}
        onAutoFixContrast={props.onAutoFixContrast}
        onSetColorblindPreview={props.onSetColorblindPreview}
        onImportThemeJson={props.onImportThemeJson}
      />

      {props.studioStatusMessage && (
        <p className="sidra-text-2xs text-primary" role="status">
          {props.studioStatusMessage}
        </p>
      )}
    </section>
  );
}
