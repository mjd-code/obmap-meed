/**
 * Theme Studio Accessibility Sub-panel: 6-Pair WCAG Contrast Matrix, 1-Click Auto-Fix,
 * Colorblind Preview Modes & Export/Import `.sidra-theme.json` controls (<= 175 lines, pure JSX).
 */

import { useState } from 'react';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import type { ContrastMatrixReport } from '@/domains/settings/shared/api/ThemeStudioService';
import type { ColorblindPreviewMode } from '@/domains/settings/shared/stores/useThemeStore';
import { cn } from '@/global/utils';
import { Eye, Wand2 } from 'lucide-react';

export interface SettingsThemeMatrixAndColorblindProps {
  contrastMatrix: ContrastMatrixReport;
  colorblindPreview: ColorblindPreviewMode;
  exportedPreview: string | null;
  onAutoFixContrast: () => Promise<void>;
  onSetColorblindPreview: (mode: ColorblindPreviewMode) => void;
  onImportThemeJson: (rawJson: string) => Promise<void>;
}

const COLORBLIND_MODES: Array<{ value: ColorblindPreviewMode; label: string }> = [
  { value: 'none', label: 'Normal' },
  { value: 'protanopia', label: 'Protanopia' },
  { value: 'deuteranopia', label: 'Deuteranopia' },
  { value: 'tritanopia', label: 'Tritanopia' },
];

export function SettingsThemeMatrixAndColorblind({
  contrastMatrix,
  colorblindPreview,
  exportedPreview,
  onAutoFixContrast,
  onSetColorblindPreview,
  onImportThemeJson,
}: SettingsThemeMatrixAndColorblindProps) {
  const [importDraft, setImportDraft] = useState('');

  return (
    <>
      <div className="rounded-md border border-border/70 bg-background/50 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="sidra-text-xs font-semibold text-foreground">
            WCAG Contrast Matrix ({contrastMatrix.pairs.length} Pasangan · Min {contrastMatrix.minRatio}:1)
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="theme-studio-autofix-btn"
            onClick={() => {
              void onAutoFixContrast();
            }}
            className="h-7 gap-1.5 sidra-text-xs"
          >
            <Wand2 className="h-3.5 w-3.5" />
            1-Click Auto-Fix Contrast
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {contrastMatrix.pairs.map((pair) => (
            <div
              key={pair.id}
              data-contrast-pair={pair.id}
              className="flex items-center justify-between gap-2 rounded border border-border/60 bg-card px-2.5 py-1.5"
            >
              <span className="sidra-text-2xs text-foreground truncate">{pair.label}</span>
              <Badge
                variant="outline"
                className={cn(
                  'sidra-text-2xs font-mono shrink-0',
                  pair.passesAAA
                    ? 'border-success/40 bg-success/10 text-success'
                    : pair.passesAA
                      ? 'border-info/40 bg-info/10 text-info'
                      : 'border-danger/40 bg-danger/10 text-danger',
                )}
              >
                {pair.ratio}:1 · {pair.passesAAA ? 'AAA' : pair.passesAA ? 'AA' : 'Fail'}
              </Badge>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/70 bg-background/50 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="sidra-text-xs font-medium text-foreground">Colorblind Preview</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {COLORBLIND_MODES.map((m) => (
            <Button
              key={m.value}
              type="button"
              size="sm"
              data-colorblind-mode={m.value}
              aria-pressed={colorblindPreview === m.value}
              variant={colorblindPreview === m.value ? 'default' : 'outline'}
              onClick={() => onSetColorblindPreview(m.value)}
              className="h-7 sidra-text-xs"
            >
              {m.label}
            </Button>
          ))}
        </div>
      </div>

      {exportedPreview && (
        <textarea
          readOnly
          aria-label="Exported Sidra Theme JSON"
          value={exportedPreview}
          className="w-full h-24 rounded border border-border bg-background p-2 font-mono sidra-text-2xs"
        />
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={importDraft}
          onChange={(e) => setImportDraft(e.target.value)}
          placeholder="Tempel isi .sidra-theme.json untuk impor cepat..."
          aria-label="Paste Sidra Theme JSON"
          className="flex-1 h-7 rounded border border-border bg-background px-2 font-mono sidra-text-2xs"
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            if (importDraft.trim()) {
              void onImportThemeJson(importDraft);
              setImportDraft('');
            }
          }}
          className="h-7 sidra-text-xs"
        >
          Terapkan Theme JSON
        </Button>
      </div>
    </>
  );
}
