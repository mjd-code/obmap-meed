/**
 * Tier 1 Worker RPC Broker & Isolated Sandbox Session (`@sidra/sdk`, ADR-0022 AC-9).
 * Routes allowlisted RPC requests through PermissionBroker-guarded `SidraAppFacade`.
 */

import type { SdkEventMap, SidraAppFacade } from '../types';
import {
  validateDeclarativeUiTree,
  type DeclarativeUiNode,
  type SandboxProtocolMessage,
  type SandboxRpcTransport,
} from './sandbox.types';

export const ALLOWED_SANDBOX_RPC_METHODS: ReadonlySet<string> = new Set([
  'vault.getActiveVaultId',
  'vault.listNodes',
  'vault.readNoteContent',
  'vault.createNote',
  'vault.updateNoteContent',
  'metadata.getNoteMetadata',
  'metadata.getBacklinks',
  'appearance.getTokens',
  'storage.get',
  'storage.set',
  'storage.remove',
  'settings.getPluginConfig',
  'settings.setPluginConfig',
  'commands.executeCommand',
  'events.emit',
]);

async function routeRpcMethod(
  facade: SidraAppFacade,
  method: string,
  params: unknown[] = [],
): Promise<unknown> {
  if (!ALLOWED_SANDBOX_RPC_METHODS.has(method)) {
    throw new Error(`ERR_RPC_METHOD_NOT_ALLOWED: "${method}" is not in Tier 1 RPC allowlist.`);
  }
  switch (method) {
    case 'vault.getActiveVaultId':
      return facade.vault.getActiveVaultId();
    case 'vault.listNodes':
      return facade.vault.listNodes();
    case 'vault.readNoteContent':
      return facade.vault.readNoteContent(String(params[0] ?? ''));
    case 'vault.createNote':
      return facade.vault.createNote(
        String(params[0] ?? 'Untitled'),
        String(params[1] ?? ''),
        params[2] ? String(params[2]) : null,
      );
    case 'vault.updateNoteContent':
      return facade.vault.updateNoteContent(String(params[0] ?? ''), String(params[1] ?? ''));
    case 'metadata.getNoteMetadata':
      return facade.metadata.getNoteMetadata(
        String(params[0] ?? ''),
        typeof params[1] === 'string' ? params[1] : undefined,
      );
    case 'metadata.getBacklinks':
      return facade.metadata.getBacklinks(String(params[0] ?? ''));
    case 'appearance.getTokens':
      return facade.appearance.getTokens();
    case 'storage.get':
      return facade.storage.get(String(params[0] ?? ''));
    case 'storage.set':
      return facade.storage.set(String(params[0] ?? ''), params[1]);
    case 'storage.remove':
      return facade.storage.remove(String(params[0] ?? ''));
    case 'settings.getPluginConfig':
      return facade.settings.getPluginConfig();
    case 'settings.setPluginConfig':
      return facade.settings.setPluginConfig((params[0] as Record<string, unknown>) ?? {});
    case 'commands.executeCommand':
      return facade.commands.executeCommand(String(params[0] ?? ''));
    case 'events.emit':
      facade.events.emit(params[0] as keyof SdkEventMap, params[1] as never);
      return true;
    default:
      throw new Error(`ERR_RPC_METHOD_NOT_ALLOWED: "${method}"`);
  }
}

export interface SandboxWorkerRuntimeApi {
  rpc: <T = unknown>(method: string, ...params: unknown[]) => Promise<T>;
  render: (surfaceId: string, tree: DeclarativeUiNode) => void;
  onAction: (handler: (msg: { surfaceId: string; actionId: string; payload?: unknown }) => void | Promise<void>) => void;
  onCommand: (handler: (method: string, params: unknown[]) => unknown | Promise<unknown>) => void;
}

export type SandboxWorkerEntry = (ctx: SandboxWorkerRuntimeApi) => void | Promise<void>;

export function createBrowserWorkerTransport(workerSource: string): SandboxRpcTransport {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Web Worker API is unavailable in this environment.');
  }
  const blob = new Blob([workerSource], { type: 'application/javascript' });
  const blobUrl = URL.createObjectURL(blob);
  const worker = new Worker(blobUrl, { type: 'module' });
  const listeners = new Set<(message: SandboxProtocolMessage) => void>();

  worker.addEventListener('message', (event: MessageEvent<SandboxProtocolMessage>) => {
    for (const listener of listeners) listener(event.data);
  });

  return {
    postMessage: (message) => worker.postMessage(message),
    onMessage: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    terminate: () => {
      listeners.clear();
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
    },
  };
}

export function createInMemorySandboxTransport(workerEntry: SandboxWorkerEntry): SandboxRpcTransport {
  let terminated = false;
  const hostListeners = new Set<(message: SandboxProtocolMessage) => void>();
  const pendingWorkerCalls = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  let actionHandler: Parameters<SandboxWorkerRuntimeApi['onAction']>[0] | null = null;
  let commandHandler: Parameters<SandboxWorkerRuntimeApi['onCommand']>[0] | null = null;
  let reqSeq = 0;

  const emitToHost = (message: SandboxProtocolMessage) => {
    if (terminated) return;
    queueMicrotask(() => {
      if (terminated) return;
      for (const l of hostListeners) l(message);
    });
  };

  const workerCtx: SandboxWorkerRuntimeApi = {
    rpc: <T = unknown>(method: string, ...params: unknown[]) => {
      if (terminated) return Promise.reject(new Error('Sandbox terminated'));
      const id = `wrpc-${++reqSeq}`;
      return new Promise<T>((resolve, reject) => {
        pendingWorkerCalls.set(id, { resolve: resolve as (v: unknown) => void, reject });
        emitToHost({ type: 'rpc:request', id, method, params });
      });
    },
    render: (surfaceId, tree) => emitToHost({ type: 'ui:render', surfaceId, tree }),
    onAction: (handler) => {
      actionHandler = handler;
    },
    onCommand: (handler) => {
      commandHandler = handler;
    },
  };

  void Promise.resolve().then(() => {
    if (!terminated) return workerEntry(workerCtx);
  });

  return {
    postMessage: (message) => {
      if (terminated) return;
      queueMicrotask(async () => {
        if (terminated) return;
        if (message.type === 'rpc:response') {
          const pending = pendingWorkerCalls.get(message.id);
          if (!pending) return;
          pendingWorkerCalls.delete(message.id);
          if (message.ok) pending.resolve(message.result);
          else pending.reject(new Error(message.error || 'RPC error'));
        } else if (message.type === 'ui:action') {
          await actionHandler?.(message);
        } else if (message.type === 'rpc:request') {
          try {
            const result = await commandHandler?.(message.method, message.params ?? []);
            emitToHost({ type: 'rpc:response', id: message.id, ok: true, result });
          } catch (err) {
            emitToHost({
              type: 'rpc:response',
              id: message.id,
              ok: false,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }
      });
    },
    onMessage: (listener) => {
      hostListeners.add(listener);
      return () => hostListeners.delete(listener);
    },
    terminate: () => {
      terminated = true;
      hostListeners.clear();
      for (const [, p] of pendingWorkerCalls) p.reject(new Error('Sandbox terminated'));
      pendingWorkerCalls.clear();
    },
  };
}

export class SandboxHostSession {
  private surfaces = new Map<string, DeclarativeUiNode>();
  private surfaceErrors = new Map<string, string>();
  private listeners = new Set<() => void>();
  private pendingCalls = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private unsubTransport: () => void;
  private disposed = false;
  private version = 0;
  private hostSeq = 0;

  constructor(
    private readonly facade: SidraAppFacade,
    private readonly transport: SandboxRpcTransport,
  ) {
    this.unsubTransport = this.transport.onMessage((msg) => void this.handleMessage(msg));
  }

  private notify(): void {
    this.version += 1;
    for (const l of this.listeners) l();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = (): number => this.version;
  getSurfaceTree = (surfaceId: string): DeclarativeUiNode | null => this.surfaces.get(surfaceId) ?? null;
  getSurfaceError = (surfaceId: string): string | null => this.surfaceErrors.get(surfaceId) ?? null;
  isDisposed = (): boolean => this.disposed;

  private async handleMessage(message: SandboxProtocolMessage): Promise<void> {
    if (this.disposed) return;
    if (message.type === 'rpc:request') {
      try {
        const result = await routeRpcMethod(this.facade, message.method, message.params ?? []);
        this.transport.postMessage({ type: 'rpc:response', id: message.id, ok: true, result });
      } catch (err) {
        this.transport.postMessage({
          type: 'rpc:response',
          id: message.id,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return;
    }

    if (message.type === 'rpc:response') {
      const pending = this.pendingCalls.get(message.id);
      if (!pending) return;
      this.pendingCalls.delete(message.id);
      if (message.ok) pending.resolve(message.result);
      else pending.reject(new Error(message.error || 'Worker RPC failed'));
      return;
    }

    if (message.type === 'ui:render') {
      const check = validateDeclarativeUiTree(message.tree);
      if (check.valid === true) {
        this.surfaces.set(message.surfaceId, check.tree);
        this.surfaceErrors.delete(message.surfaceId);
      } else {
        this.surfaces.delete(message.surfaceId);
        this.surfaceErrors.set(message.surfaceId, check.error);
      }
      this.notify();
    }
  }

  dispatchAction(surfaceId: string, actionId: string, payload?: unknown): void {
    if (this.disposed) return;
    this.transport.postMessage({ type: 'ui:action', surfaceId, actionId, payload });
  }

  callWorker<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
    if (this.disposed) return Promise.reject(new Error('SandboxHostSession is disposed'));
    const id = `hrpc-${++this.hostSeq}`;
    return new Promise<T>((resolve, reject) => {
      this.pendingCalls.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.transport.postMessage({ type: 'rpc:request', id, method, params });
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubTransport();
    for (const [, p] of this.pendingCalls) p.reject(new Error('SandboxHostSession disposed'));
    this.pendingCalls.clear();
    this.surfaces.clear();
    this.surfaceErrors.clear();
    this.transport.terminate();
    this.notify();
  }
}
