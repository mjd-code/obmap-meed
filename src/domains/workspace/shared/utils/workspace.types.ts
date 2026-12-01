/**
 * Workspace layout model (Phase 3).
 *
 * The workspace is a tree: Split -> (Split | Group) -> Leaf.
 * A Group is a tab strip holding one or more leaves; a Leaf renders one view.
 */

export type BuiltInViewType =
  | 'markdown'
  | 'canvas'
  | 'explorer'
  | 'graph'
  | 'deep-explorer'
  | 'backlinks'
  | 'settings'
  | 'workspace-setup'
  | 'empty';
export type ViewType = BuiltInViewType | (string & {});

/**
 * Volatile per-tab Explorer/Canvas filter & view state stored in `.sidra/workspace-state.json` (Scope C).
 * Mutating this never touches `.sidra/config.json` (Scope B) unless explicitly saved as Vault Default.
 */
export interface VolatileExplorerTabState {
  activeView?: 'graph' | 'diagram' | 'table' | 'cards' | 'tree';
  reorganizeBy?: 'hierarchy' | 'properties' | 'tags' | 'backlinks' | 'keywords';
  restructureMode?: 'virtual_grouping' | 'physical_file_sync';
  maxDepth?: number;
  branchFilter?: string;
  showOrphans?: boolean;
  diagramSolver?: 'mindmap' | 'fishbone' | 'timeline' | 'argument-map' | 'skill-tree';
}

export interface ViewState {
  type: ViewType;
  /** Node id for markdown / backlinks views. */
  nodeId?: string;
  title: string;
  mode?: 'source' | 'live' | 'reading';
  /** Selected subsection for the settings view. */
  settingsSection?: string;
  /** Canvas tabs: network graph (`free-force`) or deterministic solver (`mindmap`, etc.). */
  canvasMode?: 'graph' | 'mindmap';
  /** Per-tab volatile Explorer Views state stored in `.sidra/workspace-state.json` (`ADR-0025`, `ADR-0026`). */
  explorerState?: VolatileExplorerTabState;
}

export interface WorkspaceLeaf {
  kind: 'leaf';
  id: string;
  view: ViewState;
  pinned: boolean;
}

export interface WorkspaceGroup {
  kind: 'group';
  id: string;
  leaves: WorkspaceLeaf[];
  activeLeafId: string | null;
}

export interface WorkspaceSplit {
  kind: 'split';
  id: string;
  direction: 'horizontal' | 'vertical';
  children: WorkspaceNode[];
  sizes: number[];
}

export type WorkspaceNode = WorkspaceGroup | WorkspaceSplit;

export type OpenMode = 'tab' | 'split-horizontal' | 'split-vertical';
