/**
 * Canonical `.sidra/` vault bundle path constants (`ADR-0019`, `ADR-0026`).
 * Placed in `src/global/config/` so graph/settings/vault can share path strings
 * without coupling domain modules directly.
 */

export const SIDRA_DIR = '.sidra';
export const SIDRA_CONFIG_REL_PATH = 'config.json';
export const SIDRA_WORKSPACE_STATE_REL_PATH = 'workspace-state.json';
export const SIDRA_MINDMAP_LAYOUT_REL_PATH = 'mindmap-layout.json';
export const SIDRA_TEMPLATES_REL_DIR = 'templates';
export const SIDRA_BUNDLE_SUBDIRS = ['fonts', 'themes', 'snippets', 'plugins', 'templates'] as const;
