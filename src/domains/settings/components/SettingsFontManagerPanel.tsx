/**
 * Universal Font Engine Panel (`#font-manager`, <= 250 lines, pure JSX).
 * Manages 5 typography slots, scale sliders, 7 bundled offline `.woff2` fonts
 * (including OpenDyslexic), and `.sidra/fonts/` local importer (ADR-0020).
 */

import { useState, type ChangeEvent } from 'react';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { Label } from '@/global/ui/label';
import {
  CORE_OFFLINE_FONTS,
  getSlotFontOptions,
  type FontSlotKey,
} from '@/domains/settings/shared/api/FontEngine';
import type { AppearanceTypographyConfig } from '@/domains/settings/shared/stores/useThemeStore';
import type { ImportedFontRecord } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import { CheckCircle2, Trash2, Type, Upload } from 'lucide-react';

export interface SettingsFontManagerPanelProps {
  typography: AppearanceTypographyConfig;
  importedFonts: readonly ImportedFontRecord[];
  fontStatusMessage: string | null;
  onUpdateTypography: (patch: Partial<AppearanceTypographyConfig>) => void;
  onImportFont: (fileName: string, data: ArrayBuffer, family?: string) => Promise<void>;
  onRemoveFont: (fontId: string) => Promise<void>;
}

const FONT_SLOT_META: Array<{
  key: FontSlotKey;
  id: string;
  label: string;
  propKey: keyof AppearanceTypographyConfig;
}> = [
  { key: 'ui', id: 'ui-font', label: 'UI Font', propKey: 'uiFont' },
  { key: 'prose', id: 'prose-font', label: 'Prose Font', propKey: 'proseFont' },
  { key: 'heading', id: 'heading-font', label: 'Heading Font', propKey: 'headingFont' },
  { key: 'mono', id: 'mono-font', label: 'Mono Font', propKey: 'monoFont' },
  { key: 'graph', id: 'graph-font', label: 'Graph Canvas2D Font', propKey: 'graphFont' },
];

export function SettingsFontManagerPanel({
  typography,
  importedFonts,
  fontStatusMessage,
  onUpdateTypography,
  onImportFont,
  onRemoveFont,
}: SettingsFontManagerPanelProps) {
  const [familyDraft, setFamilyDraft] = useState('');

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    await onImportFont(file.name, buffer, familyDraft.trim() || undefined);
    setFamilyDraft('');
    e.target.value = '';
  };

  return (
    <section
      id="font-manager"
      className="rounded-lg border border-border bg-card/50 p-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Type className="h-4 w-4 text-primary" />
          <div>
            <h2 className="sidra-text-sm font-semibold text-foreground">
              Universal Font Engine & 5 Slot Tipografi
            </h2>
            <p className="sidra-text-2xs text-muted-foreground">
              7 font inti offline (.woff2, termasuk OpenDyslexic) + impor lokal ke .sidra/fonts/.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="sidra-text-2xs gap-1 border-success/40 bg-success/10 text-success">
          <CheckCircle2 className="h-3 w-3" />
          {CORE_OFFLINE_FONTS.length} Core Offline Ready
        </Badge>
      </div>

      {/* 5 Typography Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {FONT_SLOT_META.map((slot) => {
          const currentValue = String(typography[slot.propKey] ?? '');
          const options = getSlotFontOptions(slot.key, importedFonts);
          const mergedOptions = options.includes(currentValue)
            ? options
            : [currentValue, ...options].filter(Boolean);

          return (
            <div key={slot.id} className="space-y-1.5">
              <Label htmlFor={slot.id} className="sidra-text-xs text-muted-foreground">
                {slot.label}
              </Label>
              <select
                id={slot.id}
                value={currentValue}
                onChange={(e) => onUpdateTypography({ [slot.propKey]: e.target.value })}
                className="w-full h-8 rounded-md border border-border bg-background px-2.5 sidra-text-xs text-foreground [color-scheme:dark] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {mergedOptions.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {/* Scale & Rhythm Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex justify-between sidra-text-xs">
            <Label htmlFor="ui-scale">UI Scale</Label>
            <span className="font-mono text-muted-foreground">
              {Math.round(typography.uiScale * 100)}%
            </span>
          </div>
          <input
            id="ui-scale"
            type="range"
            min="0.85"
            max="1.25"
            step="0.05"
            value={typography.uiScale}
            onChange={(e) => onUpdateTypography({ uiScale: Number(e.target.value) })}
            className="w-full accent-primary"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between sidra-text-xs">
            <Label htmlFor="prose-size">Reading Size</Label>
            <span className="font-mono text-muted-foreground">{typography.proseSize}px</span>
          </div>
          <input
            id="prose-size"
            type="range"
            min="12"
            max="24"
            step="1"
            value={typography.proseSize}
            onChange={(e) => onUpdateTypography({ proseSize: Number(e.target.value) })}
            className="w-full accent-primary"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between sidra-text-xs">
            <Label htmlFor="prose-lh">Line Height</Label>
            <span className="font-mono text-muted-foreground">{typography.lineHeight}</span>
          </div>
          <input
            id="prose-lh"
            type="range"
            min="1.4"
            max="2.0"
            step="0.05"
            value={typography.lineHeight}
            onChange={(e) => onUpdateTypography({ lineHeight: Number(e.target.value) })}
            className="w-full accent-primary"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between sidra-text-xs">
            <Label htmlFor="readable-width">Readable Width</Label>
            <span className="font-mono text-muted-foreground">{typography.readableWidth}ch</span>
          </div>
          <input
            id="readable-width"
            type="range"
            min="48"
            max="110"
            step="2"
            value={typography.readableWidth}
            onChange={(e) => onUpdateTypography({ readableWidth: Number(e.target.value) })}
            className="w-full accent-primary"
          />
        </div>
      </div>

      {/* Local Font Importer */}
      <div className="rounded-md border border-border/70 bg-background/60 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="sidra-text-xs font-medium text-foreground">
            Impor Font Lokal (.woff2 / .ttf / .otf, maks. 5 MB)
          </span>
          <span className="sidra-text-2xs text-muted-foreground">
            Disimpan content-addressed ke .sidra/fonts/ + FontFace API
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={familyDraft}
            onChange={(e) => setFamilyDraft(e.target.value)}
            placeholder="Nama Family Opsional (mis. Garamond Scholar)"
            aria-label="Custom Font Family Name"
            className="flex-1 min-w-[180px] h-8 rounded-md border border-border bg-background px-2.5 sidra-text-xs text-foreground"
          />
          <label className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card hover:bg-muted cursor-pointer sidra-text-xs font-medium text-foreground">
            <Upload className="h-3.5 w-3.5" />
            <span>Pilih Berkas Font</span>
            <input
              type="file"
              accept=".woff2,.ttf,.otf"
              aria-label="Import Local Font File"
              onChange={(e) => {
                void handleFileUpload(e);
              }}
              className="sr-only"
            />
          </label>
        </div>

        {fontStatusMessage && (
          <p className="sidra-text-2xs text-primary" role="status">
            {fontStatusMessage}
          </p>
        )}

        {importedFonts.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {importedFonts.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded border border-border/60 bg-card/70 px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <p className="sidra-text-xs font-medium text-foreground truncate">{f.family}</p>
                  <p className="sidra-text-2xs text-muted-foreground font-mono truncate">
                    {f.format.toUpperCase()} · {Math.max(1, Math.round(f.size_bytes / 1024))} KB · sha256:{f.sha256.slice(0, 10)}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove imported font ${f.family}`}
                  onClick={() => {
                    void onRemoveFont(f.id);
                  }}
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
