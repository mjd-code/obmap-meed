/**
 * Shared cross-domain DTOs and ontology contracts (`ADR-0023`, `ADR-0029`).
 * Keeps domain layers decoupled by holding shared types in `src/global/types/`.
 */

export const CANONICAL_THEME_PRESET_IDS = [
  'sidra-midnight',
  'obsidian-oled',
  'daylight-paper',
  'warm-sepia',
  'nord-scholar',
  'high-contrast-aaa',
] as const;

export type WorkspaceModeId = 'freeform' | 'atlas' | 'studio' | 'study' | 'academy';
export type ModeId = WorkspaceModeId;
export type WorkspaceModeCatalogId = WorkspaceModeId | 'scholar';
export type DeepExplorerViewKind = 'graph' | 'diagram' | 'table' | 'cards' | 'tree';
export type ReorganizeBy = 'hierarchy' | 'properties' | 'tags' | 'backlinks' | 'keywords';
export type RestructureMode = 'virtual_grouping' | 'physical_file_sync';
export type GraphSolverKind = 'mindmap' | 'fishbone' | 'timeline' | 'argument-map' | 'skill-tree';
export type PresentationLens = 'atlas' | 'publication' | 'course' | 'template';
export type PublicFormat = PresentationLens;
export type PresetOrigin = 'core_preset' | 'user_custom' | 'community_preset';
export type PresetCatalogGroup = 'built_in' | 'user_custom' | 'community';
export type ConnectorStyleId = 'bezier' | 'orthogonal' | 'straight';
export type AppThemeId = (typeof CANONICAL_THEME_PRESET_IDS)[number] | (string & {});
export type InterfaceProfileId = 'minimal' | 'balanced' | 'pro' | 'custom';
export type AppLocale = 'en' | 'id';
export type SettingsTier = 'essentials' | 'advanced';

export interface WorkspacePresetPatch {
  primaryMode: WorkspaceModeId;
  presetOrigin: PresetOrigin;
  defaultView: DeepExplorerViewKind;
  reorganizeBy: ReorganizeBy;
  restructureMode: RestructureMode;
  defaultSolver: GraphSolverKind;
  connectorStyle: ConnectorStyleId;
  hideOrphanNodes: boolean;
  theme?: AppThemeId;
  aiAssistantEnabled?: boolean;
  defaultLens: PresentationLens;
  academyEnabled: boolean;
  zenFocusMode: boolean;
  defaultTemplate: string;
  requiredYaml?: string[];
  strictValidation?: boolean;
}

export interface WorkspacePresetEntry {
  id: string;
  name: string;
  group: PresetCatalogGroup;
  primaryMode: WorkspaceModeCatalogId;
  origin: PresetOrigin;
  authorHandle: string;
  description: string;
  badge?: string;
  previewOnly?: boolean;
  isDefault?: boolean;
  configPatch: WorkspacePresetPatch;
}

export interface VaultRef {
  id: string;
  name: string;
  slug?: string;
}

export interface NoteRef {
  id: string;
  title: string;
  slug?: string;
  vaultId?: string;
}

export type VaultScopeFilter = 'all' | 'public' | 'shared' | 'private_local';

export interface ExplorerNode {
  id: string;
  name: string;
  content: string;
  type: 'folder' | 'file' | 'media' | 'pdf';
  parentId: string | null;
  depth: number;
  tags: string[];
  mediaType?: 'image' | 'audio' | 'video' | 'pdf' | 'epub';
}

export type CommunityStorageOrigin =
  | 'public_listed'
  | 'public_unlisted'
  | 'shared'
  | 'cloud_private'
  | 'local_folder'
  | 'indexed_db';

export type CommunitySvgKind =
  | 'mindmap'
  | 'argument-map'
  | 'skill-tree'
  | 'fishbone'
  | 'constellation'
  | 'timeline';

export interface CommunityVaultItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  lens: PresentationLens;
  primaryMode: WorkspaceModeId;
  defaultDeepExplorerView: DeepExplorerViewKind;
  presetOrigin: PresetOrigin;
  origin: CommunityStorageOrigin;
  notesCount: number;
  updatedAt: string;
  topic: string;
  svgKind: CommunitySvgKind;
}

export type ShareDrawerTab = 'share' | 'publish' | 'access' | 'versions';
export type ShareDrawerScope = 'vault' | 'node';
export type VcsHistoryScope = 'note' | 'vault';

export interface ActiveHistoryPreview {
  revisionId: string;
  nodeId: string;
  nodeName: string;
  timestamp: number;
  authorLabel: string;
  authorType: 'user' | 'ai_agent' | 'system';
  label?: string;
  changeSummary?: string;
  contentBefore: string;
  contentCurrent: string;
  source: 'local' | 'cloud' | 'snapshot';
}
