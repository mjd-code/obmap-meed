/**
 * Type contracts for `@sidra/sdk` v1 — 11 Domain API Facades (`app.<domain>`, ADR-0022).
 */

import type { ReactNode } from 'react';
import type { ChromeLayoutService } from '@/domains/workspace/shared/api/ChromeLayoutService';
import type {
  RegisteredDockPanelDescriptor,
  RegisteredPaneActionDescriptor,
  RegisteredRibbonItemDescriptor,
  RegisteredStatusBarWidgetDescriptor,
  RegisteredTopBarSlotDescriptor,
  RegisteredViewDescriptor,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import type { Backlink, Node } from '@/global/stores';
import type { CachedMetadata } from '@/domains/metadata/shared/api/MetadataCache';
import type { OpenMode, ViewState } from '@/domains/workspace/shared/utils/workspace.types';
import type { AppearanceConfigBlock } from '@/domains/settings/shared/utils/sidraConfigV4.schema';
import type { ExtensionManifest, ExtensionPermission } from './manifest.schema';

export interface Disposable {
  dispose(): void;
}

export interface SdkCommandDescriptor {
  id: string;
  title: string;
  defaultHotkey?: string;
  callback: () => void | Promise<void>;
}

export interface SdkSettingSectionDescriptor {
  id: string;
  pluginId: string;
  title: string;
  subSettingId?: string;
  description?: string;
  render: (ctx: { vaultId: string; pluginId: string }) => ReactNode;
}

export interface SdkGraphLayoutSolverDescriptor {
  id: string;
  label: string;
  /** Must remain `true` under Invariant #2 (continuous physics belongs solely to Free-Force). */
  deterministic: boolean;
  continuousSimulation?: boolean;
  solve: (nodes: Node[], activeNodeId?: string | null) => Map<string, { x: number; y: number }>;
}

export interface SdkSlashCommandDescriptor {
  id: string;
  label: string;
  hint?: string;
  execute: (ctx: { nodeId: string | null }) => string | void;
}

export type SdkMarkdownPostProcessor = (content: string, ctx: { nodeId: string | null }) => string;

export type SdkEventMap = {
  'vault:file-open': { nodeId: string; title: string };
  'vault:switch': { vaultId: string; name: string };
  'layout:change': { reason: string };
  'theme:change': { themeId: string; mode: 'light' | 'dark' | 'system' };
  'font:ready': { family?: string; reason: string };
};

export interface SidraVaultFacade {
  getActiveVaultId(): string;
  listNodes(): Node[];
  getNodeById(nodeId: string): Node | null;
  readNoteContent(nodeId: string): string | null;
  createNote(name: string, content: string, parentId?: string | null): Node;
  updateNoteContent(nodeId: string, content: string): boolean;
  deleteNote(nodeId: string): boolean;
  readBundleTextAsset(relPath: string): Promise<string | null>;
  writeBundleTextAsset(relPath: string, text: string): Promise<void>;
}

export interface SidraWorkspaceFacade {
  registerView(descriptor: Omit<RegisteredViewDescriptor, 'core'>): Disposable;
  registerSidebarDock(descriptor: Omit<RegisteredDockPanelDescriptor, 'core'>): Disposable;
  addRibbonIcon(descriptor: Omit<RegisteredRibbonItemDescriptor, 'core'>): Disposable;
  addStatusBarItem(descriptor: Omit<RegisteredStatusBarWidgetDescriptor, 'core'>): Disposable;
  addPaneAction(descriptor: Omit<RegisteredPaneActionDescriptor, 'core'>): Disposable;
  addTopBarWidget(descriptor: Omit<RegisteredTopBarSlotDescriptor, 'core'>): Disposable;
  openLeaf(view: ViewState, mode?: OpenMode): void;
  openSidebarDock(panelId: string, side?: 'left' | 'right'): void;
  layout: Pick<
    ChromeLayoutService,
    'setRibbonPosition' | 'moveDockPanel' | 'setTabStyle' | 'setTabBarPosition' | 'setStatusBarPosition' | 'setTopBarMode'
  >;
}

export interface SidraAppearanceFacade {
  getTokens(): Record<string, string>;
  getActiveConfig(): AppearanceConfigBlock;
  applyThemePreset(presetId: string): void;
  registerSnippet(name: string, rawCss: string): Promise<void>;
  onThemeChange(cb: (payload: SdkEventMap['theme:change']) => void): Disposable;
}

export interface SidraEditorFacade {
  registerSlashCommand(desc: SdkSlashCommandDescriptor): Disposable;
  registerMarkdownPostProcessor(fn: SdkMarkdownPostProcessor): Disposable;
  requestMeasure(): void;
}

export interface SidraGraphFacade {
  registerLayoutSolver(solver: SdkGraphLayoutSolverDescriptor): Disposable;
  listLayoutSolvers(): SdkGraphLayoutSolverDescriptor[];
  getNodes(): Node[];
  refreshCanvas(): void;
}

export interface SidraMetadataFacade {
  getNoteMetadata(nodeId: string, content?: string): CachedMetadata | null;
  getBacklinks(nodeId: string): Backlink[];
  registerSchemaProvider(id: string, requiredKeys: string[]): Disposable;
}

export interface SidraCommandsFacade {
  registerCommand(descriptor: SdkCommandDescriptor): Disposable;
  executeCommand(commandId: string): Promise<boolean>;
  listCommands(): Array<Omit<SdkCommandDescriptor, 'callback'>>;
}

export interface SidraSettingsFacade {
  registerSection(section: Omit<SdkSettingSectionDescriptor, 'pluginId'>): Disposable;
  getPluginConfig<T extends Record<string, unknown> = Record<string, unknown>>(): T;
  setPluginConfig(patch: Record<string, unknown>): boolean;
}

export interface SidraEventsFacade {
  on<K extends keyof SdkEventMap>(event: K, handler: (payload: SdkEventMap[K]) => void): Disposable;
  emit<K extends keyof SdkEventMap>(event: K, payload: SdkEventMap[K]): void;
}

export interface SidraVcsFacade {
  listSnapshots(): Promise<Array<{ id: string; timestamp: number }>>;
  createSnapshot(): Promise<void>;
  getSaveStatus(): string;
}

export interface SidraStorageFacade {
  get<T = unknown>(key: string): T | undefined;
  set(key: string, value: unknown): boolean;
  remove(key: string): boolean;
  clear(): boolean;
}

export interface SidraAppFacade {
  readonly manifest: ExtensionManifest;
  hasPermission(permission: ExtensionPermission): boolean;
  vault: SidraVaultFacade;
  workspace: SidraWorkspaceFacade;
  appearance: SidraAppearanceFacade;
  editor: SidraEditorFacade;
  graph: SidraGraphFacade;
  metadata: SidraMetadataFacade;
  commands: SidraCommandsFacade;
  settings: SidraSettingsFacade;
  events: SidraEventsFacade;
  vcs: SidraVcsFacade;
  storage: SidraStorageFacade;
}
