/**
 * Layout Density, Radius, Accessibility Motion & Multi-Snippet CSS Tokenizer Panel (<= 240 lines, pure JSX).
 */

import { useState } from 'react';
import { Badge } from '@/global/ui/badge';
import { Button } from '@/global/ui/button';
import { Label } from '@/global/ui/label';
import { Switch } from '@/global/ui/switch';
import { Textarea } from '@/global/ui/textarea';
import {
  DENSITY_OPTIONS,
  RADIUS_OPTIONS,
} from '@/domains/settings/shared/hooks/useSettingsAppearanceController';
import type {
  AppearanceLayoutConfig,
  AppearanceMotionConfig,
} from '@/domains/settings/shared/stores/useThemeStore';
import type { SnippetFileRecord } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import { HelpHint } from '@/global/components/HelpHint';
import { useTranslation } from '@/global/i18n';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';

export interface SettingsAppearanceBehaviorPanelProps {
  layout: AppearanceLayoutConfig;
  motion: AppearanceMotionConfig;
  cssDraft: string;
  rejectedRules: string[];
  snippetFiles: readonly SnippetFileRecord[];
  onUpdateLayout: (patch: Partial<AppearanceLayoutConfig>) => void;
  onUpdateMotion: (patch: Partial<AppearanceMotionConfig>) => void;
  onCssDraftChange: (value: string) => void;
  onApplyCss: () => void;
  onSaveSnippetFile: (name: string, css: string) => Promise<void>;
  onToggleSnippetFile: (id: string, enabled: boolean) => Promise<void>;
  onReorderSnippetFile: (id: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteSnippetFile: (id: string) => Promise<void>;
  onReset: () => void;
}

export function SettingsAppearanceBehaviorPanel({
  layout,
  motion,
  cssDraft,
  rejectedRules,
  snippetFiles,
  onUpdateLayout,
  onUpdateMotion,
  onCssDraftChange,
  onApplyCss,
  onSaveSnippetFile,
  onToggleSnippetFile,
  onReorderSnippetFile,
  onDeleteSnippetFile,
  onReset,
}: SettingsAppearanceBehaviorPanelProps) {
  const [snippetName, setSnippetName] = useState('');
  const { t } = useTranslation();

  const sortedSnippets = [...snippetFiles].sort((a, b) => a.priority - b.priority);

  return (
    <>
      <section className="rounded-lg border border-border bg-card/50 p-4 space-y-4">
        <h2 className="sidra-text-sm font-semibold text-foreground">
          Densitas, Sudut & Aksesibilitas
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="sidra-text-xs text-muted-foreground">Spatial Density</Label>
            <div className="flex flex-wrap gap-1.5">
              {DENSITY_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={layout.density === opt.value ? 'default' : 'outline'}
                  onClick={() => onUpdateLayout({ density: opt.value })}
                  className="h-7 sidra-text-xs"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="sidra-text-xs text-muted-foreground">Border Radius</Label>
            <div className="flex flex-wrap gap-1.5">
              {RADIUS_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={layout.radiusPreset === opt.value ? 'default' : 'outline'}
                  onClick={() => onUpdateLayout({ radiusPreset: opt.value })}
                  className="h-7 sidra-text-xs"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2">
            <Label htmlFor="reduced-motion" className="sidra-text-xs">
              Reduced Motion
            </Label>
            <Switch
              id="reduced-motion"
              checked={motion.reducedMotion}
              onCheckedChange={(checked) => onUpdateMotion({ reducedMotion: checked })}
            />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2">
            <Label htmlFor="glass-effects" className="sidra-text-xs">
              Glass Blur Effects
            </Label>
            <Switch
              id="glass-effects"
              checked={motion.glassEffects}
              onCheckedChange={(checked) => onUpdateMotion({ glassEffects: checked })}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2">
          <div className="flex items-center gap-1.5">
            <Label className="sidra-text-xs">{t('settings.appearance.loaderStyleLabel')}</Label>
            <HelpHint topic="loader-style" />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('settings.appearance.loaderStyleLabel')}>
            {(
              [
                { value: 'lottie', label: t('settings.appearance.loaderStyleLottie') },
                { value: 'progression', label: t('settings.appearance.loaderStyleProgression') },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                data-testid={`loader-style-${opt.value}`}
                aria-pressed={(motion.loaderStyle ?? 'lottie') === opt.value}
                variant={(motion.loaderStyle ?? 'lottie') === opt.value ? 'default' : 'outline'}
                onClick={() => onUpdateMotion({ loaderStyle: opt.value })}
                className="h-7 sidra-text-xs"
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
      </section>

      <section
        id="css-snippets"
        className="rounded-lg border border-border bg-card/50 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="sidra-text-sm font-semibold text-foreground">
              Multi-Snippet CSS Tokenizer Sanitizer
            </h2>
            <p className="sidra-text-2xs text-muted-foreground">
              Mendukung multi-berkas <code>.sidra/snippets/*.css</code>, <code>@media</code>/<code>@container</code>/<code>@supports</code>, dan scoping <code>.sidra-themed-root</code>.
            </p>
          </div>
          {rejectedRules.length > 0 && (
            <Badge
              variant="outline"
              className="sidra-text-2xs border-warning/40 bg-warning/10 text-warning"
            >
              {rejectedRules.length} aturan ditolak
            </Badge>
          )}
        </div>

        {sortedSnippets.length > 0 && (
          <div className="space-y-1.5">
            {sortedSnippets.map((item, idx) => (
              <div
                key={item.id}
                data-snippet-id={item.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <p className="sidra-text-xs font-medium text-foreground truncate">{item.name}</p>
                  <p className="sidra-text-2xs font-mono text-muted-foreground truncate">
                    {item.path} · priority #{idx + 1}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={idx === 0}
                    aria-label={`Move ${item.name} up`}
                    onClick={() => {
                      void onReorderSnippetFile(item.id, 'up');
                    }}
                    className="h-6 w-6 p-0"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={idx === sortedSnippets.length - 1}
                    aria-label={`Move ${item.name} down`}
                    onClick={() => {
                      void onReorderSnippetFile(item.id, 'down');
                    }}
                    className="h-6 w-6 p-0"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </Button>
                  <Switch
                    aria-label={`Toggle snippet ${item.name}`}
                    checked={item.enabled}
                    onCheckedChange={(checked) => {
                      void onToggleSnippetFile(item.id, checked);
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete snippet ${item.name}`}
                    onClick={() => {
                      void onDeleteSnippetFile(item.id);
                    }}
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Textarea
          value={cssDraft}
          onChange={(e) => onCssDraftChange(e.target.value)}
          placeholder=".note-title { letter-spacing: 0.02em; }"
          className="min-h-[84px] font-mono sidra-text-xs"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={onApplyCss}>
              Terapkan Inline
            </Button>
            <input
              type="text"
              value={snippetName}
              onChange={(e) => setSnippetName(e.target.value)}
              placeholder="Nama file (mis. compact-cards)"
              aria-label="New Snippet File Name"
              className="h-8 w-44 rounded-md border border-border bg-background px-2 sidra-text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                const name = snippetName.trim() || `snippet-${sortedSnippets.length + 1}`;
                setSnippetName('');
                void onSaveSnippetFile(name, cssDraft);
              }}
              className="h-8 gap-1 sidra-text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Simpan ke .sidra/snippets/
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onReset}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Appearance
          </Button>
        </div>
      </section>
    </>
  );
}
