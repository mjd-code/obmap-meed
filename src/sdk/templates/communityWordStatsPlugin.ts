/**
 * Official Tier 1 Sandboxed Template Community Plugin: Word & Goal Stats (`@sidra/sdk` v1, Wave E).
 * Executes inside an isolated Worker RPC boundary using Declarative Native UI + CSP Iframe Host.
 */

import type { ExtensionManifest } from '../manifest.schema';
import { registerTier1SandboxPlugin } from '../sandbox/Tier1SandboxLoader';
import type { SandboxWorkerEntry } from '../sandbox/WorkerRpcBroker';
import type { DeclarativeUiNode } from '../sandbox/sandbox.types';

export const COMMUNITY_WORD_STATS_MANIFEST: ExtensionManifest = {
  id: 'org.sidra.community.word-stats',
  name: 'Word & Goal Stats (Tier 1 Sandbox)',
  version: '1.0.0',
  kind: 'plugin',
  sdkVersion: '^1.0.0',
  trustTier: 'sandboxed',
  license: 'MIT',
  author: 'Sidra Community Examples',
  description: 'Template plugin komunitas Tier 1 berbasis Worker RPC, Declarative UI, Hotkeys & CSP Iframe.',
  permissions: ['ui:only', 'vault:read'],
  contributes: {
    commands: [{ id: 'word-stats.recount', title: 'Recount Vault Words', defaultHotkey: 'Mod-Shift-W' }],
    settings: [{ id: 'ext-word-stats', title: 'Word & Goal Stats (Sandbox)', subSettingId: 'vault_advanced' }],
  },
  attribution: {
    repository: 'https://example.org/sidra-word-stats-template',
    adoptedFrom: null,
  },
};

export const COMMUNITY_WORD_STATS_IFRAME_HTML = `
  <div class="sidra-card" id="status-banner">
    <strong>CSP Sandbox Widget:</strong> Theme tokens synchronized cleanly without DOM access.
  </div>
`;

interface SimpleNodeLike {
  type?: string;
  content?: string;
}

export const wordStatsWorkerEntry: SandboxWorkerEntry = async (ctx) => {
  const renderStats = async () => {
    const rawNodes = (await ctx.rpc<SimpleNodeLike[]>('vault.listNodes')) ?? [];
    const savedGoal = Number((await ctx.rpc<number | undefined>('storage.get', 'wordGoal')) ?? 500);
    const tokens = (await ctx.rpc<Record<string, string>>('appearance.getTokens')) ?? {};

    const files = rawNodes.filter((n) => n.type !== 'folder');
    const totalWords = files.reduce((sum, n) => {
      const count = (n.content ?? '').trim().split(/\s+/).filter(Boolean).length;
      return sum + count;
    }, 0);

    const tree: DeclarativeUiNode = {
      kind: 'card',
      title: 'Vault Word & Goal Statistics',
      subtitle: `Tier 1 Worker RPC · Primary Token ${tokens.primary ?? 'default'}`,
      children: [
        {
          kind: 'stack',
          direction: 'horizontal',
          gap: 'md',
          children: [
            { kind: 'badge', label: 'Tier 1 Worker RPC', variant: 'info' },
            { kind: 'stat', label: 'Notes', value: String(files.length) },
            { kind: 'stat', label: 'Total Words', value: String(totalWords) },
            { kind: 'stat', label: 'Word Goal', value: String(savedGoal) },
          ],
        },
        {
          kind: 'stack',
          direction: 'horizontal',
          gap: 'sm',
          children: [
            { kind: 'button', actionId: 'word-stats:bump-goal', label: '+100 Goal', variant: 'outline' },
            { kind: 'button', actionId: 'word-stats:recount', label: 'Recount', variant: 'secondary' },
          ],
        },
      ],
    };
    ctx.render('ext-word-stats', tree);
  };

  ctx.onAction(async ({ actionId }) => {
    if (actionId === 'word-stats:bump-goal') {
      const current = Number((await ctx.rpc<number | undefined>('storage.get', 'wordGoal')) ?? 500);
      await ctx.rpc('storage.set', 'wordGoal', current + 100);
      await renderStats();
      return;
    }
    if (actionId === 'word-stats:recount') {
      await renderStats();
    }
  });

  ctx.onCommand(async (method) => {
    if (method === 'word-stats.recount') {
      await renderStats();
      return { recounted: true };
    }
    return null;
  });

  await renderStats();
};

export function loadCommunityWordStatsTemplatePlugin() {
  return registerTier1SandboxPlugin({
    manifest: COMMUNITY_WORD_STATS_MANIFEST,
    surfaceId: 'ext-word-stats',
    surfaceTitle: 'Word & Goal Stats (Sandbox)',
    surfaceDescription: 'Dirender aman via Tier 1 Worker RPC + Declarative Native UI + CSP Iframe.',
    subSettingId: 'vault_advanced',
    workerEntry: wordStatsWorkerEntry,
    iframeHtml: COMMUNITY_WORD_STATS_IFRAME_HTML,
    iframeTitle: 'Word Stats Sandboxed Preview',
    isSideloaded: true,
  });
}
