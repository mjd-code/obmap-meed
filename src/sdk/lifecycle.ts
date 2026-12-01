/**
 * Auto-disposing `Component` and `SidraPlugin` lifecycle classes (`@sidra/sdk` v1, ADR-0022).
 * Guarantees zero leaked listeners, docks, ribbon icons, views, commands, or settings sections.
 */

import type {
  RegisteredDockPanelDescriptor,
  RegisteredPaneActionDescriptor,
  RegisteredRibbonItemDescriptor,
  RegisteredStatusBarWidgetDescriptor,
  RegisteredTopBarSlotDescriptor,
  RegisteredViewDescriptor,
} from '@/domains/workspace/shared/api/WorkspaceChromeRegistries';
import type { OpenMode, ViewState } from '@/domains/workspace/shared/utils/workspace.types';
import type { ExtensionManifest } from './manifest.schema';
import type {
  Disposable,
  SdkCommandDescriptor,
  SdkEventMap,
  SdkSettingSectionDescriptor,
  SidraAppFacade,
} from './types';

export type { Disposable };

export function toDisposable(fn: () => void): Disposable {
  let disposed = false;
  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      fn();
    },
  };
}

export class Component {
  private loaded = false;
  private disposers: Disposable[] = [];
  private children = new Set<Component>();

  load(): void {
    if (this.loaded) return;
    this.loaded = true;
    for (const child of this.children) {
      child.load();
    }
    this.onload();
  }

  unload(): void {
    if (!this.loaded) return;
    this.loaded = false;
    this.onunload();
    for (const child of this.children) {
      child.unload();
    }
    this.children.clear();
    while (this.disposers.length > 0) {
      const item = this.disposers.pop();
      try {
        item?.dispose();
      } catch (err) {
        console.warn('[SDK:Component] Cleanup error during unload:', err);
      }
    }
  }

  onload(): void {}

  onunload(): void {}

  register(resource: Disposable | (() => void)): Disposable {
    const disposable = typeof resource === 'function' ? toDisposable(resource) : resource;
    if (!this.loaded) {
      // Allow registering during onload (loaded becomes true right before onload) or pre-unload safely
    }
    this.disposers.push(disposable);
    return disposable;
  }

  registerEvent(disposable: Disposable): Disposable {
    return this.register(disposable);
  }

  addChild<T extends Component>(child: T): T {
    this.children.add(child);
    if (this.loaded) {
      child.load();
    }
    return child;
  }

  removeChild(child: Component): void {
    if (this.children.delete(child)) {
      child.unload();
    }
  }
}

export abstract class SidraPlugin extends Component {
  constructor(
    public readonly app: SidraAppFacade,
    public readonly manifest: ExtensionManifest,
  ) {
    super();
  }

  addCommand = (d: SdkCommandDescriptor): Disposable => this.register(this.app.commands.registerCommand(d));
  addRibbonIcon = (d: Omit<RegisteredRibbonItemDescriptor, 'core'>): Disposable =>
    this.register(this.app.workspace.addRibbonIcon(d));
  registerView = (d: Omit<RegisteredViewDescriptor, 'core'>): Disposable =>
    this.register(this.app.workspace.registerView(d));
  registerSidebarDock = (d: Omit<RegisteredDockPanelDescriptor, 'core'>): Disposable =>
    this.register(this.app.workspace.registerSidebarDock(d));
  addStatusBarItem = (d: Omit<RegisteredStatusBarWidgetDescriptor, 'core'>): Disposable =>
    this.register(this.app.workspace.addStatusBarItem(d));
  addPaneAction = (d: Omit<RegisteredPaneActionDescriptor, 'core'>): Disposable =>
    this.register(this.app.workspace.addPaneAction(d));
  addTopBarWidget = (d: Omit<RegisteredTopBarSlotDescriptor, 'core'>): Disposable =>
    this.register(this.app.workspace.addTopBarWidget(d));
  registerSettingSection = (s: Omit<SdkSettingSectionDescriptor, 'pluginId'>): Disposable =>
    this.register(this.app.settings.registerSection(s));
  registerAppEvent = <K extends keyof SdkEventMap>(
    e: K,
    handler: (payload: SdkEventMap[K]) => void,
  ): Disposable => this.registerEvent(this.app.events.on(e, handler));
  openLeaf = (view: ViewState, mode?: OpenMode): void => this.app.workspace.openLeaf(view, mode);
  loadData = <T extends Record<string, unknown> = Record<string, unknown>>(): T =>
    this.app.settings.getPluginConfig<T>();
  saveData = (data: Record<string, unknown>): boolean => this.app.settings.setPluginConfig(data);
}
