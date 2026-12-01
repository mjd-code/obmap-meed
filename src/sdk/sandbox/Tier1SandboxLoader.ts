/**
 * Tier 1 Sandbox Loader — Bridges `ExtensionHost` with `SandboxHostSession`,
 * `DeclarativeUiRenderer`, and `SandboxedIframeHost` (`@sidra/sdk`, ADR-0022 AC-9).
 */

import { createElement, useSyncExternalStore } from 'react';
import { extensionHost, type ExtensionPluginRecord } from '../ExtensionHost';
import { SidraPlugin } from '../lifecycle';
import type { ExtensionManifest } from '../manifest.schema';
import { DeclarativeUiRenderer } from './DeclarativeUiRenderer';
import { SandboxedIframeHost } from './SandboxedIframeHost';
import {
  SandboxHostSession,
  createBrowserWorkerTransport,
  createInMemorySandboxTransport,
  type SandboxWorkerEntry,
} from './WorkerRpcBroker';

export interface RegisterTier1SandboxOptions {
  manifest: ExtensionManifest;
  surfaceId: string;
  surfaceTitle: string;
  surfaceDescription?: string;
  subSettingId?: string;
  workerSource?: string;
  workerEntry?: SandboxWorkerEntry;
  iframeHtml?: string;
  iframeTitle?: string;
  isSideloaded?: boolean;
}

const activeSessions = new Map<string, SandboxHostSession>();

export function getTier1SandboxSession(pluginId: string): SandboxHostSession | null {
  return activeSessions.get(pluginId) ?? null;
}

function Tier1SurfaceView({
  session,
  surfaceId,
  iframeHtml,
  iframeTitle,
}: {
  session: SandboxHostSession;
  surfaceId: string;
  iframeHtml?: string;
  iframeTitle?: string;
}) {
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion);
  const tree = session.getSurfaceTree(surfaceId);
  const err = session.getSurfaceError(surfaceId);

  return createElement(
    'div',
    { className: 'space-y-3' },
    createElement(DeclarativeUiRenderer, {
      tree,
      validationError: err,
      onAction: (actionId: string, payload?: unknown) => session.dispatchAction(surfaceId, actionId, payload),
    }),
    iframeHtml
      ? createElement(SandboxedIframeHost, {
          title: iframeTitle ?? surfaceId,
          bodyHtml: iframeHtml,
          onAction: (actionId: string, payload?: unknown) => session.dispatchAction(surfaceId, actionId, payload),
        })
      : null,
  );
}

export async function registerTier1SandboxPlugin(
  options: RegisterTier1SandboxOptions,
): Promise<ExtensionPluginRecord> {
  if (!options.workerEntry && !options.workerSource) {
    throw new Error('[Tier1SandboxLoader] Must provide `workerEntry` or `workerSource`.');
  }

  return extensionHost.registerPlugin(
    options.manifest,
    (app, manifest) => {
      const transport = options.workerEntry
        ? createInMemorySandboxTransport(options.workerEntry)
        : createBrowserWorkerTransport(options.workerSource!);
      const session = new SandboxHostSession(app, transport);
      activeSessions.set(manifest.id, session);

      class Tier1HostedPlugin extends SidraPlugin {
        onload(): void {
          this.register(() => {
            activeSessions.delete(this.manifest.id);
            session.dispose();
          });

          for (const cmd of this.manifest.contributes.commands) {
            this.addCommand({
              id: cmd.id,
              title: cmd.title,
              defaultHotkey: cmd.defaultHotkey,
              callback: async () => {
                await session.callWorker(cmd.id);
              },
            });
          }

          this.registerSettingSection({
            id: options.surfaceId,
            subSettingId: options.subSettingId ?? 'vault_advanced',
            title: options.surfaceTitle,
            description: options.surfaceDescription,
            render: () =>
              createElement(Tier1SurfaceView, {
                session,
                surfaceId: options.surfaceId,
                iframeHtml: options.iframeHtml,
                iframeTitle: options.iframeTitle,
              }),
          });
        }
      }

      return new Tier1HostedPlugin(app, manifest);
    },
    { autoActivate: true, isSideloaded: options.isSideloaded },
  );
}
