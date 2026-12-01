import { useState } from "react";
import { Check, ChevronRight, Hash, PanelRight, Settings2 } from "lucide-react";
import { cn } from "@/global/utils";
import { useTranslation } from "@/global/i18n";
import { Badge } from "@/global/ui/badge";
import { Button } from "@/global/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/global/ui/popover";
import { useUserPreferencesStore } from "@/domains/settings/shared/stores/useUserPreferencesStore";
import {
  SETTINGS_CATEGORIES,
  getSubSettingsByCategory,
  type SettingsCategoryDefinition,
  type SettingsCategoryId,
  type SettingsSectionOutline,
  type SettingsSelection,
  type SettingsSubDefinition,
  type SettingsSubId,
} from "@/domains/settings/shared/utils/settingsCatalog";
import { useExtensionSettingsVersion } from "@sidra/sdk";

interface SettingsBreadcrumbBarProps {
  mode: "workspace_tab" | "full_page";
  selection: SettingsSelection;
  categoryDef: SettingsCategoryDefinition;
  subDef: SettingsSubDefinition;
  activeSectionOutline?: SettingsSectionOutline;
  rightSidebarOpen: boolean;
  onToggleRightSidebar: () => void;
  onSelectCategory: (categoryId: SettingsCategoryId) => void;
  onSelectSubSetting: (subId: SettingsSubId, sectionId?: string) => void;
  onSelectSectionSymbol: (sectionId: string) => void;
}

/** VS Code-style Interactive Breadcrumb Outline bar for `<SettingsHub />`. */
export function SettingsBreadcrumbBar({
  mode,
  selection,
  categoryDef,
  subDef,
  activeSectionOutline,
  rightSidebarOpen,
  onToggleRightSidebar,
  onSelectCategory,
  onSelectSubSetting,
  onSelectSectionSymbol,
}: SettingsBreadcrumbBarProps) {
  useExtensionSettingsVersion();
  const { t } = useTranslation();
  const settingsTier = useUserPreferencesStore((s) => s.preferences.settingsTier);
  const setSettingsTier = useUserPreferencesStore((s) => s.setSettingsTier);
  const [catOpen, setCatOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [symOpen, setSymOpen] = useState(false);

  const SubIcon = subDef.icon;
  const subListInCategory = getSubSettingsByCategory(selection.categoryId);
  const isPersonalScope = subDef.scope === "personal";
  const scopeLabel = isPersonalScope
    ? t("settings.scopePersonal")
    : subDef.scope === "vault"
      ? t("settings.scopeVault")
      : t("settings.scopeMixed");

  return (
    <header className="flex flex-shrink-0 items-center gap-2 border-b border-border px-3 py-2 sm:px-6 bg-card/40 backdrop-blur-xs">
      <div className="min-w-0 flex-1">
        <nav
          aria-label="Workspace Settings Breadcrumb Outline"
          className="flex flex-wrap items-center gap-1 sidra-text-xs text-muted-foreground"
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground shrink-0">
            <Settings2 className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline">{t("settings.workspaceSettingsTitle")}</span>
          </span>

          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />

          {/* Segment 1: Kategori */}
          <Popover open={catOpen} onOpenChange={setCatOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Pilih Kategori Settings"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-muted text-foreground font-medium transition-colors"
              >
                <span>{categoryDef.label}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-1.5 space-y-0.5">
              {SETTINGS_CATEGORIES.map((cat) => {
                const active = cat.id === selection.categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      setCatOpen(false);
                    }}
                    className={cn(
                      "w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors",
                      active ? "bg-primary/12 text-primary" : "hover:bg-muted text-foreground",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="sidra-text-xs font-semibold">{cat.order}. {cat.label}</p>
                      <p className="sidra-text-2xs text-muted-foreground truncate">{cat.shortDescription}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="outline" className="sidra-text-2xs px-1.5">{cat.count}</Badge>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />

          {/* Segment 2: Sub-Setting */}
          <Popover open={subOpen} onOpenChange={setSubOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Pilih Sub-Setting"
                className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 bg-primary/10 hover:bg-primary/15 text-primary font-semibold transition-colors max-w-[240px]"
              >
                <SubIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{subDef.label}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-1.5 space-y-0.5">
              {subListInCategory.map((item) => {
                const Icon = item.icon;
                const active = item.id === selection.subSettingId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSubSetting(item.id);
                      setSubOpen(false);
                    }}
                    className={cn(
                      "w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors",
                      active ? "bg-primary/12 text-primary" : "hover:bg-muted text-foreground",
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="sidra-text-xs font-semibold truncate">{item.label}</p>
                        <p className="sidra-text-2xs text-muted-foreground truncate">{item.shortDescription}</p>
                      </div>
                    </div>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </PopoverContent>
          </Popover>

          {/* Segment 3: #section-symbol Outline */}
          {activeSectionOutline && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 hidden sm:inline shrink-0" />
              <Popover open={symOpen} onOpenChange={setSymOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-label="Pilih Section Outline"
                    className="hidden sm:inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono sidra-text-2xs hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Hash className="h-3 w-3 text-primary" />
                    <span>{activeSectionOutline.symbol.replace(/^#/, "")}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 p-1.5 space-y-0.5">
                  {subDef.sections.map((sec) => {
                    const active = sec.id === activeSectionOutline.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        data-ext-setting-nav={sec.id}
                        onClick={() => {
                          onSelectSectionSymbol(sec.id);
                          setSymOpen(false);
                        }}
                        className={cn(
                          "w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 transition-colors",
                          active ? "bg-primary/12 text-primary" : "hover:bg-muted text-foreground",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="sidra-text-xs font-medium truncate">{sec.label}</p>
                          <p className="sidra-text-2xs font-mono text-muted-foreground truncate">{sec.symbol}</p>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </PopoverContent>
              </Popover>
            </>
          )}
        </nav>
      </div>

      <Badge
        variant="outline"
        data-testid="settings-active-scope-badge"
        data-settings-scope={subDef.scope}
        className={cn(
          "sidra-text-2xs shrink-0",
          isPersonalScope
            ? "border-primary/40 text-primary bg-primary/5"
            : "border-border text-muted-foreground bg-muted/40",
        )}
      >
        {scopeLabel}
      </Badge>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        data-testid="breadcrumb-settings-tier-toggle"
        aria-pressed={settingsTier === "advanced"}
        onClick={() => setSettingsTier(settingsTier === "advanced" ? "essentials" : "advanced")}
        className="hidden sm:inline-flex h-6 px-2 sidra-text-2xs text-muted-foreground hover:text-foreground shrink-0"
      >
        {settingsTier === "advanced" ? t("settings.tierAdvanced") : t("settings.tierEssentials")}
      </Button>

      <Badge variant="info" className="hidden sm:inline-flex sidra-text-2xs shrink-0">
        {mode === "full_page" ? "Full Page" : "Workspace Tab"}
      </Badge>

      <Button
        type="button"
        data-sidebar-toggle="true"
        variant={rightSidebarOpen ? "secondary" : "ghost"}
        size="icon-sm"
        onClick={onToggleRightSidebar}
        aria-label="Toggle Settings Categories Sidebar"
        title="Toggle Settings Sidebar"
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        <PanelRight className="h-4 w-4" />
      </Button>
    </header>
  );
}
