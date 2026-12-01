/**
 * Appearance & Accessibility Settings Section (Wave B Appearance v2, <= 200 lines, pure JSX).
 * Driven by headless controller `useSettingsAppearanceController.ts`.
 */

import {
  MODE_OPTIONS,
  useSettingsAppearanceController,
} from '@/domains/settings/shared/hooks/useSettingsAppearanceController';
import { SettingsAppearancePreviewCard } from '@/domains/settings/components/SettingsAppearancePreviewCard';
import { SettingsThemeStudioPanel } from '@/domains/settings/components/SettingsThemeStudioPanel';
import { SettingsFontManagerPanel } from '@/domains/settings/components/SettingsFontManagerPanel';
import { SettingsAppearanceBehaviorPanel } from '@/domains/settings/components/SettingsAppearanceBehaviorPanel';
import { Check, Lock } from 'lucide-react';
import { HelpHint } from '@/global/components/HelpHint';
import { useInterfaceProfile, useTranslation } from '@/global/i18n';
import { cn } from '@/global/utils';

export function SettingsAppearanceSection() {
  const ctrl = useSettingsAppearanceController();
  const { t, locale, setLocale } = useTranslation();
  const { interfaceProfile, setInterfaceProfile } = useInterfaceProfile();

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
      <fieldset disabled={ctrl.isLockedByAdmin} className="space-y-6 min-w-0">
        {ctrl.isLockedByAdmin && (
          <div className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-warning sidra-text-xs">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>
              Pengaturan Appearance dikunci oleh kebijakan organisasi ({ctrl.sourceLayer}).
            </span>
          </div>
        )}

        {/* 0. Language (EN/ID) & Interface Profile (Scope A) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-border bg-card/60 p-3.5">
          <div className="space-y-1.5">
            <p className="sidra-text-xs font-semibold text-foreground">{t('settings.languageLabel')}</p>
            <p className="sidra-text-2xs text-muted-foreground">{t('settings.languageDesc')}</p>
            <div data-testid="settings-locale-toggle" className="inline-flex rounded-md border border-border bg-background p-0.5">
              {(['en', 'id'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  data-testid={`settings-locale-${lang}`}
                  aria-pressed={locale === lang}
                  onClick={() => setLocale(lang)}
                  className={cn(
                    'px-2.5 py-1 rounded sidra-text-xs font-medium uppercase transition-colors',
                    locale === lang ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {lang === 'en' ? 'English (EN)' : 'Indonesia (ID)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <p className="sidra-text-xs font-semibold text-foreground">{t('settings.interfaceProfileLabel')}</p>
              <HelpHint topic="interface-profile" />
            </div>
            <p className="sidra-text-2xs text-muted-foreground">{t('settings.interfaceProfileDesc')}</p>
            <div data-testid="settings-interface-profile-toggle" className="inline-flex flex-wrap rounded-md border border-border bg-background p-0.5">
              {(['minimal', 'balanced', 'pro'] as const).map((profileId) => (
                <button
                  key={profileId}
                  type="button"
                  data-testid={`interface-profile-${profileId}`}
                  aria-pressed={interfaceProfile === profileId}
                  onClick={() => setInterfaceProfile(profileId)}
                  className={cn(
                    'px-2.5 py-1 rounded sidra-text-xs font-medium capitalize transition-colors',
                    interfaceProfile === profileId ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(`profiles.${profileId}` as const)}
                </button>
              ))}
              {interfaceProfile === 'custom' && (
                <div className="flex items-center gap-1.5 px-1">
                  <span
                    data-testid="appearance-custom-profile-badge"
                    className="px-1.5 py-0.5 sidra-text-xs font-semibold text-primary"
                  >
                    {t('profiles.custom')}
                  </span>
                  <button
                    type="button"
                    data-testid="appearance-reset-balanced-btn"
                    onClick={() => setInterfaceProfile('balanced')}
                    className="px-2 py-0.5 rounded border border-border sidra-text-2xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    {t('surface.resetBalanced')}
                  </button>
                </div>
              )}
            </div>
            {interfaceProfile === 'custom' && (
              <p className="sidra-text-2xs text-muted-foreground">{t('settings.customProfileNote')}</p>
            )}
          </div>
        </section>

        {/* 1. Official 6 Presets & Mode */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="sidra-text-sm font-semibold text-foreground">Tema & Mode Warna</h2>
              <p className="sidra-text-xs text-muted-foreground">
                Menyelaraskan token 3-tier --sidra-* ke DOM, Editor Markdown, Reader, dan Canvas2D.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
              {MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => ctrl.setMode(opt.value)}
                  className={cn(
                    'px-2.5 py-1 rounded-md sidra-text-xs font-medium transition-colors',
                    ctrl.appearance.mode === opt.value
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {ctrl.presets.map((preset) => {
              const isSelected = ctrl.activePreset.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-preset-id={preset.id}
                  aria-pressed={isSelected}
                  onClick={() => ctrl.handleSelectPreset(preset.id)}
                  className={cn(
                    'text-left rounded-lg border p-3 transition-all space-y-2',
                    isSelected
                      ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                      : 'border-border bg-card hover:border-muted-foreground/40',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="sidra-text-xs font-semibold text-foreground truncate">
                      {preset.label}
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: `hsl(${preset.colors.background})` }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: `hsl(${preset.colors.primary})` }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: `hsl(${preset.colors.accent})` }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border"
                      style={{ backgroundColor: `hsl(${preset.colors.foreground})` }}
                    />
                  </div>
                  <p className="sidra-text-2xs text-muted-foreground line-clamp-2">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Theme Studio (#theme-studio) */}
        <SettingsThemeStudioPanel
          activeThemeId={ctrl.activePreset.id}
          effectivePalette={ctrl.effectivePalette}
          tokenOverrides={ctrl.tokenOverrides}
          customThemes={ctrl.customThemes}
          contrastMatrix={ctrl.contrastMatrix}
          colorblindPreview={ctrl.appearance.motion.colorblindPreview}
          studioStatusMessage={ctrl.studioStatusMessage}
          onSelectPreset={ctrl.handleSelectPreset}
          onCreateCustomPreset={ctrl.handleCreateCustomPreset}
          onDuplicateActivePreset={ctrl.handleDuplicateActivePreset}
          onDeleteCustomPreset={ctrl.handleDeleteCustomPreset}
          onUpdateToken={ctrl.handleUpdateToken}
          onAutoFixContrast={ctrl.handleAutoFixMatrixContrast}
          onSetColorblindPreview={ctrl.handleSetColorblindPreview}
          onExportThemeJson={ctrl.handleExportThemeJson}
          onImportThemeJson={ctrl.handleImportThemeJson}
        />

        {/* 3. Universal Font Engine (#font-manager) */}
        <SettingsFontManagerPanel
          typography={ctrl.appearance.typography}
          importedFonts={ctrl.importedFonts}
          fontStatusMessage={ctrl.fontStatusMessage}
          onUpdateTypography={ctrl.updateTypography}
          onImportFont={ctrl.handleImportFont}
          onRemoveFont={ctrl.handleRemoveFont}
        />

        {/* 4. Density, Accessibility & Multi-Snippets (#css-snippets) */}
        <SettingsAppearanceBehaviorPanel
          layout={ctrl.appearance.layout}
          motion={ctrl.appearance.motion}
          cssDraft={ctrl.cssDraft}
          rejectedRules={ctrl.rejectedRules}
          snippetFiles={ctrl.snippetFiles}
          onUpdateLayout={ctrl.updateLayout}
          onUpdateMotion={ctrl.updateMotion}
          onCssDraftChange={ctrl.setCssDraft}
          onApplyCss={ctrl.handleApplyCss}
          onSaveSnippetFile={ctrl.handleSaveSnippetFile}
          onToggleSnippetFile={ctrl.handleToggleSnippetFile}
          onReorderSnippetFile={ctrl.handleReorderSnippetFile}
          onDeleteSnippetFile={ctrl.handleDeleteSnippetFile}
          onReset={ctrl.handleReset}
        />
      </fieldset>

      {/* Right Sticky Live Preview */}
      <div className="xl:sticky xl:top-4">
        <SettingsAppearancePreviewCard
          presetLabel={ctrl.activePreset.label}
          appearance={ctrl.appearance}
          contrastReport={ctrl.contrastReport}
          sourceLayer={ctrl.sourceLayer}
          isLockedByAdmin={ctrl.isLockedByAdmin}
          onAutoAdjustContrast={ctrl.handleAutoAdjustContrast}
        />
      </div>
    </div>
  );
}
