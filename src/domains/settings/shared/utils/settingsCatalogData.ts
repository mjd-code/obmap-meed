import {
  Activity,
  Database,
  FileCode2,
  FileUp,
  FolderGit2,
  Globe,
  Keyboard,
  KeyRound,
  Layout,
  Network,
  Palette,
  Pencil,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

export type SettingsCategoryId = "setup" | "personal" | "vault";

export type SettingsSubId =
  | "workspace_setup"
  | "personal_profile"
  | "personal_security"
  | "personal_sessions"
  | "personal_appearance"
  | "personal_reading_editor"
  | "personal_layout"
  | "personal_keyboard"
  | "personal_advanced"
  | "vault_overview"
  | "vault_mode_templates"
  | "vault_canvas_views"
  | "vault_sharing"
  | "vault_versions"
  | "vault_import_export"
  | "vault_advanced";

export type SettingsConfigScope = "personal" | "vault" | "mixed";
export type SettingsDisclosureTier = "essentials" | "advanced";

export interface SettingsSectionOutline {
  id: string;
  symbol: string;
  label: string;
}

export interface SettingsCategoryDefinition {
  id: SettingsCategoryId;
  order: 1 | 2 | 3;
  label: string;
  shortDescription: string;
  count: number;
}

export interface SettingsSubDefinition {
  id: SettingsSubId;
  order: number;
  categoryId: SettingsCategoryId;
  scope: SettingsConfigScope;
  tier: SettingsDisclosureTier;
  label: string;
  shortDescription: string;
  icon: LucideIcon;
  keywords: readonly string[];
  sections: readonly SettingsSectionOutline[];
}

export interface SettingsSelection {
  categoryId: SettingsCategoryId;
  subSettingId: SettingsSubId;
  sectionId?: string;
}

export const SETTINGS_CATEGORIES: readonly SettingsCategoryDefinition[] = [
  {
    id: "setup",
    order: 1,
    label: "Setup",
    shortDescription:
      "Opt-in guided Workspace Setup (Quick Setup & Full Setup) with live 4-surface preview.",
    count: 1,
  },
  {
    id: "personal",
    order: 2,
    label: "Personal",
    shortDescription:
      "Account identity, security, sessions, appearance, reading/writing, layout, hotkeys & Scope A JSON.",
    count: 8,
  },
  {
    id: "vault",
    order: 3,
    label: "Vault",
    shortDescription:
      "Active vault overview, Workspace Mode & templates, canvas/views, Share & Publish, Version History & Scope B JSON.",
    count: 7,
  },
] as const;

export const SETTINGS_CATALOG: readonly SettingsSubDefinition[] = [
  {
    id: "workspace_setup",
    order: 1,
    categoryId: "setup",
    scope: "mixed",
    tier: "essentials",
    label: "Workspace Setup",
    shortDescription:
      "Interactive Quick Setup & Full Setup interview with sticky Document, Canvas, Shell & JSON Diff live preview.",
    icon: Sparkles,
    keywords: [
      "setup",
      "workspace setup",
      "wizard",
      "interview",
      "quick setup",
      "full setup",
      "onboarding",
      "preview",
    ],
    sections: [
      { id: "workspace-setup", symbol: "#workspace-setup", label: "Workspace Setup Interview" },
      { id: "workspace-setup-preview", symbol: "#workspace-setup-preview", label: "Live 4-Surface Preview" },
    ],
  },
  {
    id: "personal_profile",
    order: 2,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Profile & Identity",
    shortDescription:
      "Display name, canonical @handle, bio, ORCID, affiliation, and public showcase preferences.",
    icon: UserCheck,
    keywords: ["profile", "username", "bio", "public", "handle", "avatar", "orcid", "achievements"],
    sections: [
      { id: "identity-profile", symbol: "#identity-profile", label: "Identity & Canonical Handle" },
      { id: "academic-affiliation", symbol: "#academic-affiliation", label: "Affiliation & ORCID" },
      { id: "social-links", symbol: "#social-links", label: "Social Links & Showcase" },
    ],
  },
  {
    id: "personal_security",
    order: 3,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Account & Security",
    shortDescription:
      "Manage account email, password updates, and permanent account deletion.",
    icon: KeyRound,
    keywords: ["email", "password", "security", "credentials", "delete"],
    sections: [
      { id: "email-security", symbol: "#email-security", label: "Account Email & Auth" },
      { id: "password-reset", symbol: "#password-reset", label: "Password & Security" },
      { id: "danger-zone", symbol: "#danger-zone", label: "Danger Zone" },
    ],
  },
  {
    id: "personal_sessions",
    order: 4,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Sessions & Privacy",
    shortDescription:
      "Active device sessions, local/cloud auth status, release stage info, and privacy policies.",
    icon: Activity,
    keywords: ["session", "device", "browser", "revoke", "activity", "signout", "privacy"],
    sections: [
      { id: "active-sessions", symbol: "#active-sessions", label: "Active Sessions" },
      { id: "session-policies", symbol: "#session-policies", label: "Session Policies" },
    ],
  },
  {
    id: "personal_appearance",
    order: 5,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Appearance & Language",
    shortDescription:
      "Color Scheme (Light/Dark/System), theme presets, Color Tokens WCAG, language EN/ID, typography slots, & CSS snippets.",
    icon: Palette,
    keywords: [
      "theme",
      "color scheme",
      "color tokens",
      "sidra dark",
      "daylight",
      "contrast",
      "wcag",
      "colorblind",
      "a11y",
      "font",
      "opendyslexic",
      "snippets",
      "language",
    ],
    sections: [
      { id: "global-theme-app", symbol: "#global-theme-app", label: "Color Scheme & Theme Presets" },
      { id: "theme-studio", symbol: "#theme-studio", label: "Color Tokens & WCAG Matrix" },
      { id: "font-manager", symbol: "#font-manager", label: "Universal Font Engine (5 Slots)" },
      { id: "css-snippets", symbol: "#css-snippets", label: "Multi-Snippet CSS Sanitizer" },
    ],
  },
  {
    id: "personal_reading_editor",
    order: 6,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Reading & Writing",
    shortDescription:
      "Document View defaults (Read/Edit/Source), spacing, reading width, writing assist, and formatting bar.",
    icon: Pencil,
    keywords: ["editor", "reading", "writing", "markdown", "typography", "spacing", "typing", "toolbar"],
    sections: [
      { id: "editor-typography-typing", symbol: "#editor-typography-typing", label: "Reading & Editor Options" },
    ],
  },
  {
    id: "personal_layout",
    order: 7,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Workspace Layout",
    shortDescription:
      "Interface Profile (Minimal/Balanced/Pro/Custom), TopBar, Ribbon, Tab Bar, StatusBar widgets, & Desktop/Mobile Docks.",
    icon: Layout,
    keywords: ["layout", "chrome", "interface profile", "ribbon", "topbar", "statusbar", "dock", "stacked", "tabs"],
    sections: [
      { id: "workspace-chrome", symbol: "#workspace-chrome", label: "Shell Layout & Chrome" },
    ],
  },
  {
    id: "personal_keyboard",
    order: 8,
    categoryId: "personal",
    scope: "personal",
    tier: "essentials",
    label: "Keyboard & Shortcuts",
    shortDescription:
      "Custom command keybindings and conflict detection across workspace views and plugins.",
    icon: Keyboard,
    keywords: ["hotkeys", "shortcuts", "keyboard", "keybindings"],
    sections: [
      { id: "custom-hotkeys", symbol: "#custom-hotkeys", label: "Custom Hotkeys Engine" },
    ],
  },
  {
    id: "personal_advanced",
    order: 9,
    categoryId: "personal",
    scope: "personal",
    tier: "advanced",
    label: "Personal Config (JSON)",
    shortDescription:
      "Scope A portable UserPreferences inspector (Visual Form / Raw JSON), Zod validation, export/import, & Personal-only safe reset.",
    icon: Shield,
    keywords: ["personal config", "json", "preferences", "export", "import", "reset", "scope a", "portable"],
    sections: [
      { id: "personal-config-actions", symbol: "#personal-config-actions", label: "Scope A Validation & Portability" },
      { id: "personal-raw-json", symbol: "#personal-raw-json", label: "Personal Preferences JSON Editor" },
    ],
  },
  {
    id: "vault_overview",
    order: 10,
    categoryId: "vault",
    scope: "vault",
    tier: "essentials",
    label: "Vault Overview",
    shortDescription:
      "Active vault summary, storage status, multi-vault portfolio switcher, and reference starter packs.",
    icon: Database,
    keywords: ["vault", "overview", "portfolio", "stats", "storage", "create", "delete", "switch"],
    sections: [
      { id: "cross-vault-stats", symbol: "#cross-vault-stats", label: "Vault Portfolio & Health" },
      { id: "vault-switcher-crud", symbol: "#vault-switcher-crud", label: "Vault Switcher & CRUD" },
    ],
  },
  {
    id: "vault_mode_templates",
    order: 11,
    categoryId: "vault",
    scope: "vault",
    tier: "essentials",
    label: "Mode & Templates",
    shortDescription:
      "Workspace Mode (Freeform/Atlas/Studio/Study), starters, note templates (.sidra/templates/), YAML schema, & Study rules.",
    icon: SlidersHorizontal,
    keywords: ["workspace mode", "freeform", "atlas", "studio", "study", "templates", "yaml", "schema", "diff", "impact"],
    sections: [
      { id: "dashboard-overview", symbol: "#dashboard-overview", label: "Workspace Mode Overview" },
      { id: "preset-catalog", symbol: "#preset-catalog", label: "Mode & Starter Catalogs" },
      { id: "custom-preset-builder", symbol: "#custom-preset-builder", label: "Custom Starter Builder" },
      { id: "impact-preview", symbol: "#impact-preview", label: "Impact Diff Preview" },
      { id: "yaml-schema-academy", symbol: "#yaml-schema-academy", label: "Templates, YAML Schema & Study Rules" },
    ],
  },
  {
    id: "vault_canvas_views",
    order: 12,
    categoryId: "vault",
    scope: "vault",
    tier: "essentials",
    label: "Canvas & Explorer Views",
    shortDescription:
      "Free-Force D3 physics, deterministic solvers, Canvas appearance parity, Explorer Views (Table/Cards/Tree), & restructure policy.",
    icon: Network,
    keywords: ["canvas", "explorer", "d3", "physics", "mindmap", "fishbone", "timeline", "solver", "table", "cards", "tree", "reorganize"],
    sections: [
      { id: "graph-mode-d3", symbol: "#graph-mode-d3", label: "Canvas Mode & Forces" },
      { id: "deterministic-solvers", symbol: "#deterministic-solvers", label: "Deterministic Solvers" },
      { id: "keyboard-navigation", symbol: "#keyboard-navigation", label: "Live Engine Preview" },
      { id: "explorer-lenses", symbol: "#explorer-lenses", label: "Explorer View Defaults & Depth" },
      { id: "reorganize-restructure", symbol: "#reorganize-restructure", label: "Grouping & Restructure Mode" },
      { id: "explorer-inline-canvas", symbol: "#explorer-inline-canvas", label: "Feature Toggles & Launcher" },
    ],
  },
  {
    id: "vault_sharing",
    order: 13,
    categoryId: "vault",
    scope: "vault",
    tier: "essentials",
    label: "Share & Publish",
    shortDescription:
      "Collaborator permissions, active share links, Public Format defaults, site customization, & hierarchical publish tree.",
    icon: Globe,
    keywords: [
      "share",
      "publish",
      "sharing",
      "collaborate",
      "members",
      "people",
      "access",
      "role",
      "viewer",
      "commenter",
      "contributor",
      "editor",
      "admin",
      "guest",
      "share links",
      "invite",
      "public format",
      "visibility",
      "license",
      "citation",
      "fork",
      "private",
      "matrix",
      "site",
    ],
    sections: [
      { id: "give-access-form", symbol: "#give-access-form", label: "People & Access Roles" },
      { id: "active-collaborators", symbol: "#active-collaborators", label: "Active Collaborators & Links" },
      { id: "publish-as-with", symbol: "#publish-as-with", label: "Publishing Defaults & Public Format" },
      { id: "vault-publish-cards", symbol: "#vault-publish-cards", label: "Citation, Fork & Site Settings" },
      { id: "published-notes-matrix", symbol: "#published-notes-matrix", label: "Hierarchical Publish Matrix" },
    ],
  },
  {
    id: "vault_versions",
    order: 14,
    categoryId: "vault",
    scope: "vault",
    tier: "essentials",
    label: "Version History & Sync",
    shortDescription:
      "Page Auto-History grouping & AI attribution, checkpoint schedule & retention, branch protection, & offline cloud sync.",
    icon: FolderGit2,
    keywords: ["versions", "checkpoint", "rollback", "history", "schedule", "diff", "kmr", "proposal", "sync", "offline", "ai attribution"],
    sections: [
      { id: "page-history-policy", symbol: "#page-history-policy", label: "Page Auto-History & Attribution" },
      { id: "backup-schedule", symbol: "#backup-schedule", label: "Auto-Checkpoint Policy" },
      { id: "checkpoint-retention", symbol: "#checkpoint-retention", label: "Checkpoint Retention Policy" },
      { id: "branch-protection-policy", symbol: "#branch-protection-policy", label: "Branch Protection & Sync" },
      { id: "writing-assistant-sync", symbol: "#writing-assistant-sync", label: "System & Offline Cloud Sync" },
    ],
  },
  {
    id: "vault_import_export",
    order: 15,
    categoryId: "vault",
    scope: "vault",
    tier: "essentials",
    label: "Import & Export",
    shortDescription:
      "Import Markdown/Obsidian/.zip/.sidra files and export full portable vault backups.",
    icon: FileUp,
    keywords: ["import", "export", "obsidian", "markdown", "zip", "bundle", "backup"],
    sections: [
      { id: "import-vault", symbol: "#import-vault", label: "Import Files & Archives" },
      { id: "export-vault", symbol: "#export-vault", label: "Export Vault Backup" },
    ],
  },
  {
    id: "vault_advanced",
    order: 16,
    categoryId: "vault",
    scope: "vault",
    tier: "advanced",
    label: "Vault Config & Extensions",
    shortDescription:
      "Scope B .sidra/config.json v4 editor (Visual Form / Raw JSON), export/import, Vault-only safe reset, @sidra/sdk & Extension Safe Mode.",
    icon: FileCode2,
    keywords: [
      "config",
      "json",
      "schema",
      "validator",
      "sdk",
      "raw",
      "format",
      "extensions",
      "plugins",
      "extension safe mode",
      "quarantine",
      "sideload",
    ],
    sections: [
      { id: "config-status-actions", symbol: "#config-status-actions", label: "Validation & Portability" },
      { id: "raw-json-editor", symbol: "#raw-json-editor", label: "Vault Manifest JSON Editor" },
      { id: "schema-v4-help", symbol: "#schema-v4-help", label: "Vault Manifest v4 Documentation" },
      { id: "extension-host-manager", symbol: "#extension-host-manager", label: "@sidra/sdk Host & Extension Safe Mode" },
    ],
  },
] as const;
