/**
 * `@sidra/sdk` v1 — Official Sidra Extension SDK Entry Point (ADR-0022).
 */

export * from './manifest.schema';
export * from './types';
export * from './lifecycle';
export {
  PermissionError,
  commandRegistry,
  extensionSettingsRegistry,
  editorExtensionRegistry,
  graphExtensionRegistry,
  metadataExtensionRegistry,
  sdkEventBus,
  useExtensionSettingsVersion,
  createScopedAppFacade,
} from './facades';
export {
  ExtensionHost,
  extensionHost,
  useExtensionHostSnapshot,
  type ExtensionRuntimeStatus,
  type ExtensionPluginRecord,
  type ExtensionPluginFactory,
  type ExtensionHostSnapshot,
} from './ExtensionHost';
export { CORE_PLUGIN_MANIFESTS, ensureCorePluginsBooted } from './corePlugins';
export {
  HotkeysEngine,
  hotkeysEngine,
  useHotkeysVersion,
  normalizeHotkeyCombo,
  keyboardEventToHotkey,
  type HotkeyBindingEntry,
} from './HotkeysEngine';
export * from './sandbox/sandbox.types';
export {
  ALLOWED_SANDBOX_RPC_METHODS,
  SandboxHostSession,
  createBrowserWorkerTransport,
  createInMemorySandboxTransport,
  type SandboxWorkerEntry,
  type SandboxWorkerRuntimeApi,
} from './sandbox/WorkerRpcBroker';
export { DeclarativeUiRenderer, type DeclarativeUiRendererProps } from './sandbox/DeclarativeUiRenderer';
export { SandboxedIframeHost, type SandboxedIframeHostProps } from './sandbox/SandboxedIframeHost';
export { SANDBOX_IFRAME_CSP, buildSandboxedIframeSrcDoc } from './sandbox/sandboxIframeUtils';
export {
  registerTier1SandboxPlugin,
  getTier1SandboxSession,
  type RegisterTier1SandboxOptions,
} from './sandbox/Tier1SandboxLoader';
export {
  COMMUNITY_WORD_STATS_MANIFEST,
  COMMUNITY_WORD_STATS_IFRAME_HTML,
  wordStatsWorkerEntry,
  loadCommunityWordStatsTemplatePlugin,
} from './templates/communityWordStatsPlugin';
