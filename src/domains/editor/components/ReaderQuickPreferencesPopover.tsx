import { Minus, Plus, Settings2, Type } from "lucide-react";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { Switch } from "@/global/ui/switch";
import { HelpHint } from "@/global/components/HelpHint";
import { cn } from "@/global/utils";
import { useTranslation } from "@/global/i18n";
import { useThemeStore } from "@/domains/settings/shared/stores/useThemeStore";
import { useEditorSettingsStore } from "@/domains/settings/shared/stores/useEditorSettingsStore";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import { useSettingsHubStore } from "@/domains/settings/shared/stores/useSettingsHubStore";
import { useWorkspaceStore } from "@/domains/workspace/shared/stores/useWorkspaceStore";
import { useUIStore } from "@/global/stores";
import type { CanonicalThemePresetId } from "@/domains/settings/shared/utils/themePresets";

const READER_PRESET_OPTIONS: Array<{
  id: CanonicalThemePresetId;
  label: string;
  swatchClass: string;
}> = [
  { id: "daylight-paper", label: "Paper", swatchClass: "bg-[#faf8f4] border-border" },
  { id: "warm-sepia", label: "Sepia", swatchClass: "bg-[#f3ead9] border-border" },
  { id: "sidra-midnight", label: "Midnight", swatchClass: "bg-[#12121b] border-primary/50" },
  { id: "obsidian-oled", label: "OLED", swatchClass: "bg-black border-border" },
];

const PROSE_FONT_OPTIONS = [
  { id: "Inter", label: "Sans" },
  { id: "Newsreader", label: "Serif" },
  { id: "JetBrains Mono", label: "Mono" },
  { id: "OpenDyslexic", label: "Dyslexic" },
] as const;

const MIN_PROSE_SIZE = 13;
const MAX_PROSE_SIZE = 24;

export function ReaderQuickPreferencesPopover() {
  const { t } = useTranslation();
  const themeAppearance = useThemeStore((s) => s.appearance);
  const setPreset = useThemeStore((s) => s.setPreset);
  const updateTypography = useThemeStore((s) => s.updateTypography);

  const editorAppearance = useEditorSettingsStore((s) => s.appearance);
  const editorBehavior = useEditorSettingsStore((s) => s.behavior);
  const editorToolbar = useEditorSettingsStore((s) => s.toolbar);
  const updateEditorAppearance = useEditorSettingsStore((s) => s.updateAppearance);
  const updateEditorBehavior = useEditorSettingsStore((s) => s.updateBehavior);
  const customizeEditorToolbar = useUserPreferencesStore((s) => s.customizeEditorToolbar);

  const proseSize = themeAppearance.typography.proseSize;
  const activeFont = themeAppearance.typography.proseFont;
  const lineHeight = themeAppearance.typography.lineHeight;
  const layoutWidth = editorAppearance.layoutWidth;
  const isReadingDefault = editorBehavior.defaultViewMode === "reading";

  const setProseSize = (next: number) => {
    const clamped = Math.min(MAX_PROSE_SIZE, Math.max(MIN_PROSE_SIZE, next));
    updateTypography({ proseSize: clamped });
  };

  const lineSpacingOptions = [
    { value: 1.5, label: t("editor.quickPrefsSpacingCompact") },
    { value: 1.7, label: t("editor.quickPrefsSpacingComfort") },
    { value: 1.9, label: t("editor.quickPrefsSpacingRelaxed") },
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          data-testid="reader-quick-prefs-trigger"
          className="h-9 w-9 sm:h-7 sm:w-7 text-muted-foreground hover:text-foreground"
          aria-label={t("editor.quickPrefsAria")}
          title={t("editor.quickPrefsTitle")}
        >
          <Type className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        data-testid="reader-quick-prefs-popover"
        className="w-72 p-3 space-y-3 bg-popover border-border shadow-xl z-50"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="sidra-text-xs font-semibold text-foreground">
            {t("editor.quickPrefsTitle")}
          </span>
          <HelpHint topic="reading-first" />
        </div>

        <div className="space-y-1.5">
          <span className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("editor.quickPrefsTheme")}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {READER_PRESET_OPTIONS.map((preset) => {
              const isActive = themeAppearance.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPreset(preset.id)}
                  aria-pressed={isActive}
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-2 py-1.5 sidra-text-xs font-medium transition-colors cursor-pointer",
                    isActive
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className={cn("h-3 w-3 rounded-full border shrink-0", preset.swatchClass)} />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("editor.quickPrefsFont")}
          </span>
          <div className="grid grid-cols-4 gap-1">
            {PROSE_FONT_OPTIONS.map((font) => {
              const isActive = activeFont === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => updateTypography({ proseFont: font.id })}
                  aria-pressed={isActive}
                  className={cn(
                    "rounded-md border px-1.5 py-1.5 sidra-text-2xs font-medium transition-colors truncate cursor-pointer",
                    isActive
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {font.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/50">
          <span className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("editor.quickPrefsSize")}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={proseSize <= MIN_PROSE_SIZE}
              onClick={() => setProseSize(proseSize - 1)}
              aria-label={t("editor.quickPrefsDecreaseFont")}
            >
              <Minus className="h-3 w-3" />
            </Button>
            <span className="w-10 text-center font-mono sidra-text-xs tabular-nums text-foreground">
              {proseSize}px
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={proseSize >= MAX_PROSE_SIZE}
              onClick={() => setProseSize(proseSize + 1)}
              aria-label={t("editor.quickPrefsIncreaseFont")}
            >
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-border/50">
          <span className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("editor.quickPrefsLineHeight")}
          </span>
          <div className="grid grid-cols-3 gap-1">
            {lineSpacingOptions.map((opt) => {
              const isActive = Math.abs(lineHeight - opt.value) < 0.08;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateTypography({ lineHeight: opt.value })}
                  aria-pressed={isActive}
                  className={cn(
                    "rounded-md border px-2 py-1 sidra-text-2xs font-medium transition-colors cursor-pointer",
                    isActive
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-border/50">
          <span className="sidra-text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("editor.quickPrefsWidth")}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(["readable", "wide"] as const).map((w) => {
              const isActive = layoutWidth === w;
              return (
                <button
                  key={w}
                  type="button"
                  data-testid={`quick-width-${w}`}
                  onClick={() => updateEditorAppearance({ layoutWidth: w })}
                  aria-pressed={isActive}
                  className={cn(
                    "rounded-md border px-2 py-1 sidra-text-2xs font-medium transition-colors cursor-pointer",
                    isActive
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {w === "readable"
                    ? t("editor.quickPrefsWidthReadable")
                    : t("editor.quickPrefsWidthWide")}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50">
          <span className="sidra-text-xs text-foreground">
            {t("editor.quickPrefsDefaultRead")}
          </span>
          <Switch
            checked={isReadingDefault}
            onCheckedChange={(checked) =>
              updateEditorBehavior({ defaultViewMode: checked ? "reading" : "live" })
            }
            aria-label={t("editor.quickPrefsDefaultRead")}
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-border/50">
          {(
            [
              { testId: "editor-surface-toggle-toolbar", active: editorToolbar.showToolbar, label: t("editor.formattingToolbar"), onToggle: () => customizeEditorToolbar({ show_toolbar: !editorToolbar.showToolbar }) },
              { testId: "editor-surface-toggle-properties", active: editorToolbar.showProperties, label: t("editor.propertiesBar"), onToggle: () => customizeEditorToolbar({ show_properties: !editorToolbar.showProperties }) },
            ] as const
          ).map((item) => (
            <button
              key={item.testId}
              type="button"
              data-testid={item.testId}
              aria-pressed={item.active}
              onClick={item.onToggle}
              className={cn(
                "flex items-center justify-between rounded-md border px-2 py-1 text-[11px] transition-colors",
                item.active ? "border-border bg-background text-foreground" : "border-border/50 bg-muted/30 text-muted-foreground",
              )}
            >
              <span className="truncate">{item.label}</span>
              <span className="font-mono text-primary ml-1">{item.active ? "On" : "Off"}</span>
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="reader-open-settings"
          onClick={() => {
            useSettingsHubStore.getState().selectSettings("personal_reading_editor");
            useWorkspaceStore.getState().openView({
              type: "settings",
              title: t("settings.workspaceSettingsTitle"),
              settingsSection: "personal_reading_editor",
            });
            useUIStore.getState().setRightSidebarOpen(true);
          }}
          className="w-full h-7 sidra-text-2xs gap-1.5"
        >
          <Settings2 className="h-3 w-3" />
          {t("editor.openAllReadingSettings")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
