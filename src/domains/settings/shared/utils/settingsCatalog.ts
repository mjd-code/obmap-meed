import {
  SETTINGS_CATALOG,
  SETTINGS_CATEGORIES,
  type SettingsCategoryDefinition,
  type SettingsCategoryId,
  type SettingsConfigScope,
  type SettingsSectionOutline,
  type SettingsSelection,
  type SettingsSubDefinition,
  type SettingsSubId,
} from "./settingsCatalogData";
import { extensionSettingsRegistry } from "@sidra/sdk";

export * from "./settingsCatalogData";

export interface SettingsSearchHit {
  sub: SettingsSubDefinition;
  matchedSection?: SettingsSectionOutline;
}

export const ADVANCED_SECTION_IDS: ReadonlySet<string> = new Set([
  "personal-config-actions",
  "personal-raw-json",
  "config-status-actions",
  "raw-json-editor",
  "schema-v4-help",
  "extension-host-manager",
]);

export const LEGACY_SUBSETTING_ALIASES: Record<
  string,
  { subId: SettingsSubId; sectionId?: string }
> = {
  // Legacy SettingsHub sub-setting IDs (v0.1.x -> v0.5.5)
  setup_studio: { subId: "workspace_setup" },
  account_profile: { subId: "personal_profile" },
  account_credentials: { subId: "personal_security" },
  account_sessions: { subId: "personal_sessions" },
  workspace_preset: { subId: "vault_mode_templates" },
  workspace_appearance: { subId: "personal_appearance", sectionId: "global-theme-app" },
  workspace_editor_hotkeys: {
    subId: "personal_reading_editor",
    sectionId: "editor-typography-typing",
  },
  workspace_visual_engine: { subId: "vault_canvas_views", sectionId: "graph-mode-d3" },
  workspace_deep_explorer: {
    subId: "vault_mode_templates",
    sectionId: "yaml-schema-academy",
  },
  workspace_config_json: { subId: "vault_advanced", sectionId: "raw-json-editor" },
  vault_dashboard: { subId: "vault_overview" },
  vault_vcs_history: { subId: "vault_versions" },
  vault_members: { subId: "vault_sharing", sectionId: "give-access-form" },
  vault_collaborating: { subId: "vault_sharing", sectionId: "give-access-form" },
  vault_publish: { subId: "vault_sharing", sectionId: "publish-as-with" },

  // Legacy SettingsSectionId aliases (pre-Wave 2)
  setup: { subId: "workspace_setup" },
  account: { subId: "personal_profile" },
  appearance: { subId: "personal_appearance", sectionId: "global-theme-app" },
  editor: { subId: "personal_reading_editor", sectionId: "editor-typography-typing" },
  system: { subId: "vault_versions", sectionId: "writing-assistant-sync" },
  "graph-engine": { subId: "vault_canvas_views", sectionId: "graph-mode-d3" },
  configuration: { subId: "vault_advanced", sectionId: "raw-json-editor" },
  schema: { subId: "vault_mode_templates", sectionId: "yaml-schema-academy" },
  features: { subId: "vault_canvas_views", sectionId: "explorer-inline-canvas" },
  vaults: { subId: "vault_overview" },
  roles: { subId: "vault_sharing", sectionId: "give-access-form" },
  workspace: { subId: "personal_appearance" },
  vault: { subId: "vault_overview" },
};

export const LEGACY_ANCHOR_ALIASES: Record<string, { subId: SettingsSubId; sectionId: string }> = {
  "setup-studio": { subId: "workspace_setup", sectionId: "workspace-setup" },
  "workspace-setup": { subId: "workspace_setup", sectionId: "workspace-setup" },
  "workspace-setup-preview": { subId: "workspace_setup", sectionId: "workspace-setup-preview" },
  "identity-profile": { subId: "personal_profile", sectionId: "identity-profile" },
  "academic-affiliation": { subId: "personal_profile", sectionId: "academic-affiliation" },
  "social-links": { subId: "personal_profile", sectionId: "social-links" },
  "achievements-showcase": { subId: "personal_profile", sectionId: "social-links" },
  "email-security": { subId: "personal_security", sectionId: "email-security" },
  "password-reset": { subId: "personal_security", sectionId: "password-reset" },
  "danger-zone": { subId: "personal_security", sectionId: "danger-zone" },
  "active-sessions": { subId: "personal_sessions", sectionId: "active-sessions" },
  "session-policies": { subId: "personal_sessions", sectionId: "session-policies" },
  "global-theme-app": { subId: "personal_appearance", sectionId: "global-theme-app" },
  "theme-studio": { subId: "personal_appearance", sectionId: "theme-studio" },
  "font-manager": { subId: "personal_appearance", sectionId: "font-manager" },
  "css-snippets": { subId: "personal_appearance", sectionId: "css-snippets" },
  "editor-typography-typing": {
    subId: "personal_reading_editor",
    sectionId: "editor-typography-typing",
  },
  "workspace-chrome": { subId: "personal_layout", sectionId: "workspace-chrome" },
  "custom-hotkeys": { subId: "personal_keyboard", sectionId: "custom-hotkeys" },
  "personal-config-actions": {
    subId: "personal_advanced",
    sectionId: "personal-config-actions",
  },
  "personal-raw-json": { subId: "personal_advanced", sectionId: "personal-raw-json" },
  "cross-vault-stats": { subId: "vault_overview", sectionId: "cross-vault-stats" },
  "vault-switcher-crud": { subId: "vault_overview", sectionId: "vault-switcher-crud" },
  "dashboard-overview": { subId: "vault_mode_templates", sectionId: "dashboard-overview" },
  "preset-catalog": { subId: "vault_mode_templates", sectionId: "preset-catalog" },
  "custom-preset-builder": { subId: "vault_mode_templates", sectionId: "custom-preset-builder" },
  "impact-preview": { subId: "vault_mode_templates", sectionId: "impact-preview" },
  "yaml-schema-academy": { subId: "vault_mode_templates", sectionId: "yaml-schema-academy" },
  "note-templates-manager": { subId: "vault_mode_templates", sectionId: "yaml-schema-academy" },
  "graph-mode-d3": { subId: "vault_canvas_views", sectionId: "graph-mode-d3" },
  "deterministic-solvers": { subId: "vault_canvas_views", sectionId: "deterministic-solvers" },
  "keyboard-navigation": { subId: "vault_canvas_views", sectionId: "keyboard-navigation" },
  "explorer-lenses": { subId: "vault_canvas_views", sectionId: "explorer-lenses" },
  "reorganize-restructure": { subId: "vault_canvas_views", sectionId: "reorganize-restructure" },
  "explorer-inline-canvas": { subId: "vault_canvas_views", sectionId: "explorer-inline-canvas" },
  "publish-as-with": { subId: "vault_sharing", sectionId: "publish-as-with" },
  "vault-publish-cards": { subId: "vault_sharing", sectionId: "vault-publish-cards" },
  "published-notes-matrix": { subId: "vault_sharing", sectionId: "published-notes-matrix" },
  "give-access-form": { subId: "vault_sharing", sectionId: "give-access-form" },
  "active-collaborators": { subId: "vault_sharing", sectionId: "active-collaborators" },
  "page-history-policy": { subId: "vault_versions", sectionId: "page-history-policy" },
  "snapshots-rollback": { subId: "vault_versions", sectionId: "backup-schedule" },
  "backup-schedule": { subId: "vault_versions", sectionId: "backup-schedule" },
  "checkpoint-retention": { subId: "vault_versions", sectionId: "checkpoint-retention" },
  "branch-protection-policy": { subId: "vault_versions", sectionId: "branch-protection-policy" },
  "vcs-visual-diff": { subId: "vault_versions", sectionId: "branch-protection-policy" },
  "writing-assistant-sync": { subId: "vault_versions", sectionId: "writing-assistant-sync" },
  "import-vault": { subId: "vault_import_export", sectionId: "import-vault" },
  "export-vault": { subId: "vault_import_export", sectionId: "export-vault" },
  "config-status-actions": { subId: "vault_advanced", sectionId: "config-status-actions" },
  "raw-json-editor": { subId: "vault_advanced", sectionId: "raw-json-editor" },
  "schema-v4-help": { subId: "vault_advanced", sectionId: "schema-v4-help" },
  "extension-host-manager": { subId: "vault_advanced", sectionId: "extension-host-manager" },
};

export function isAdvancedSettingsHit(hit: SettingsSearchHit): boolean {
  if (hit.sub.tier === "advanced") return true;
  if (hit.matchedSection && ADVANCED_SECTION_IDS.has(hit.matchedSection.id)) return true;
  return false;
}

export function getScopeBadgeType(scope: SettingsConfigScope): SettingsConfigScope {
  return scope;
}

function withExtensionSections(sub: SettingsSubDefinition): SettingsSubDefinition {
  const extSections = extensionSettingsRegistry.getSectionsForSubSetting(sub.id);
  if (extSections.length === 0) return sub;
  return {
    ...sub,
    sections: [
      ...sub.sections,
      ...extSections.map((sec) => ({
        id: sec.id,
        symbol: `#${sec.id}`,
        label: sec.title,
      })),
    ],
  };
}

export function isSettingsCategoryId(value: string | undefined): value is SettingsCategoryId {
  return value === "setup" || value === "personal" || value === "vault";
}

export function isSettingsSubId(value: string | undefined): value is SettingsSubId {
  return SETTINGS_CATALOG.some((s) => s.id === value);
}

export function getCategoryDefinition(
  categoryId: SettingsCategoryId,
): SettingsCategoryDefinition {
  return SETTINGS_CATEGORIES.find((c) => c.id === categoryId) ?? SETTINGS_CATEGORIES[1];
}

export function getSubSettingDefinition(subSettingId: SettingsSubId): SettingsSubDefinition {
  const base =
    SETTINGS_CATALOG.find((s) => s.id === subSettingId) ??
    SETTINGS_CATALOG.find((s) => s.id === "personal_profile")!;
  return withExtensionSections(base);
}

export function getSubSettingsByCategory(
  categoryId: SettingsCategoryId,
): SettingsSubDefinition[] {
  return SETTINGS_CATALOG.filter((s) => s.categoryId === categoryId);
}

export function getCategoryCounts(): Record<SettingsCategoryId, number> {
  return {
    setup: getSubSettingsByCategory("setup").length,
    personal: getSubSettingsByCategory("personal").length,
    vault: getSubSettingsByCategory("vault").length,
  };
}

export function getDefaultSectionId(subSettingId: SettingsSubId): string {
  return getSubSettingDefinition(subSettingId).sections[0]?.id ?? "";
}

export function normalizeSettingsSelection(
  subSettingId: SettingsSubId,
  sectionId?: string,
): SettingsSelection {
  const def = getSubSettingDefinition(subSettingId);
  const cleanAnchor = sectionId?.replace(/^#/, "");
  const anchorMapped = cleanAnchor ? LEGACY_ANCHOR_ALIASES[cleanAnchor] : undefined;
  const resolvedSection =
    def.sections.find((sec) => sec.id === cleanAnchor)?.id ??
    (anchorMapped?.subId === def.id ? anchorMapped.sectionId : undefined) ??
    def.sections[0]?.id;
  return {
    categoryId: def.categoryId,
    subSettingId: def.id,
    sectionId: resolvedSection,
  };
}

/** Resolve any canonical `#anchor` or legacy anchor into a canonical `SettingsSelection`. */
export function resolveSettingsAnchor(anchor: string): SettingsSelection | null {
  const clean = anchor.trim().replace(/^#/, "");
  if (!clean) return null;
  for (const sub of SETTINGS_CATALOG) {
    const resolved = withExtensionSections(sub);
    if (resolved.sections.some((s) => s.id === clean)) {
      return normalizeSettingsSelection(resolved.id, clean);
    }
  }
  const alias = LEGACY_ANCHOR_ALIASES[clean];
  if (alias) {
    return normalizeSettingsSelection(alias.subId, alias.sectionId);
  }
  return null;
}

/** Resolve any canonical `SettingsSubId`, category ID, legacy ID, or `#anchor` into a normalized `SettingsSelection`. */
export function resolveSettingsSelection(
  input?: string,
  sectionId?: string,
): SettingsSelection {
  const cleanAnchor = sectionId?.trim().replace(/^#/, "");
  if (cleanAnchor) {
    const byAnchor = resolveSettingsAnchor(cleanAnchor);
    if (byAnchor && (!input || isSettingsSubId(input) || input in LEGACY_SUBSETTING_ALIASES)) {
      if (!input) return byAnchor;
      const targetSub = isSettingsSubId(input) ? input : LEGACY_SUBSETTING_ALIASES[input].subId;
      if (byAnchor.subSettingId === targetSub) return byAnchor;
    }
  }
  if (input && input.startsWith("#")) {
    const byInputAnchor = resolveSettingsAnchor(input);
    if (byInputAnchor) return byInputAnchor;
  }
  if (isSettingsSubId(input)) {
    return normalizeSettingsSelection(input, cleanAnchor);
  }
  if (input && input in LEGACY_SUBSETTING_ALIASES) {
    const mapped = LEGACY_SUBSETTING_ALIASES[input];
    return normalizeSettingsSelection(mapped.subId, cleanAnchor ?? mapped.sectionId);
  }
  if (isSettingsCategoryId(input)) {
    const first = getSubSettingsByCategory(input)[0];
    if (first) return normalizeSettingsSelection(first.id, cleanAnchor);
  }
  return normalizeSettingsSelection("personal_profile", cleanAnchor);
}

/** Resolve `/settings`, `/settings/:category`, `/settings/:category/:section` route params. */
export function resolveRouteToSettingsSelection(
  category?: string,
  section?: string,
): SettingsSelection {
  if (isSettingsSubId(section)) {
    return normalizeSettingsSelection(section);
  }
  if (section && (section in LEGACY_SUBSETTING_ALIASES || section.startsWith("#"))) {
    return resolveSettingsSelection(section);
  }
  if (section) {
    const anchorMatch = resolveSettingsAnchor(section);
    if (anchorMatch) return anchorMatch;
  }
  if (isSettingsSubId(category)) {
    return normalizeSettingsSelection(category);
  }
  if (category && category in LEGACY_SUBSETTING_ALIASES) {
    return resolveSettingsSelection(category);
  }
  if (isSettingsCategoryId(category)) {
    const first = getSubSettingsByCategory(category)[0];
    if (first) return normalizeSettingsSelection(first.id);
  }
  return normalizeSettingsSelection("personal_profile");
}

export function searchSettingsCatalog(
  query: string,
): Array<{ sub: SettingsSubDefinition; matchedSection?: SettingsSectionOutline }> {
  const q = query.trim().toLowerCase();
  if (!q) return SETTINGS_CATALOG.map((sub) => ({ sub: withExtensionSections(sub) }));

  const results: Array<{ sub: SettingsSubDefinition; matchedSection?: SettingsSectionOutline }> = [];
  const seenIds = new Set<SettingsSubId>();

  for (const sub of SETTINGS_CATALOG) {
    const resolvedSub = withExtensionSections(sub);
    const categoryLabel = getCategoryDefinition(resolvedSub.categoryId).label.toLowerCase();
    const matchedSection = resolvedSub.sections.find(
      (sec) =>
        sec.label.toLowerCase().includes(q) ||
        sec.symbol.toLowerCase().includes(q) ||
        sec.id.toLowerCase().includes(q),
    );
    const subMatch =
      resolvedSub.label.toLowerCase().includes(q) ||
      resolvedSub.shortDescription.toLowerCase().includes(q) ||
      categoryLabel.includes(q) ||
      resolvedSub.id.toLowerCase().includes(q) ||
      resolvedSub.keywords.some((kw) => kw.toLowerCase().includes(q));
    if (subMatch || matchedSection) {
      seenIds.add(resolvedSub.id);
      results.push({ sub: resolvedSub, matchedSection });
    }
  }

  const cleanQ = q.replace(/^#/, "");
  if (cleanQ.length >= 2) {
    for (const [aliasKey, target] of Object.entries(LEGACY_ANCHOR_ALIASES)) {
      if (aliasKey.includes(cleanQ) && !seenIds.has(target.subId)) {
        const sub = getSubSettingDefinition(target.subId);
        const matchedSection = sub.sections.find((s) => s.id === target.sectionId) ?? sub.sections[0];
        seenIds.add(target.subId);
        results.push({ sub, matchedSection });
      }
    }
  }

  return results;
}
