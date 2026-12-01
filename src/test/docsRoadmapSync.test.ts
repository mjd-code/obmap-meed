// @vitest-environment node
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const execFileAsync = promisify(execFile);

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(TEST_DIR, '../..');
const VERSION_SCRIPTS_DIR = path.join(WORKSPACE_ROOT, 'scripts', 'version');
const DOCS_BUILD_SCRIPT = path.join(WORKSPACE_ROOT, 'scripts', 'docs', 'build.mjs');
const HOOK_SRC_PATH = path.join(WORKSPACE_ROOT, '.githooks', 'commit-msg');

const tempDirs: string[] = [];

async function gitAsync(repoDir: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', args, {
    cwd: repoDir,
    encoding: 'utf8',
  });
  return String(stdout ?? '').trim();
}

async function runNodeScriptAsync(
  repoDir: string,
  scriptPath: string,
  args: string[] = [],
  extraEnv: Record<string, string> = {},
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [scriptPath, ...args],
      {
        cwd: repoDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          SIDRA_DOCS_CHECK_CMD: 'node .test-helpers/ok.mjs',
          SIDRA_VERIFY_CMD: 'node .test-helpers/ok.mjs',
          ...extraEnv,
        },
      },
    );
    return { ok: true, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') };
  } catch (err) {
    const execErr = err as { stdout?: unknown; stderr?: unknown; message?: string };
    return {
      ok: false,
      stdout: String(execErr.stdout ?? ''),
      stderr: String(execErr.stderr ?? execErr.message ?? ''),
    };
  }
}

function writeFile(repoDir: string, relPath: string, content: string): void {
  const full = path.join(repoDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function readChangelogLines(repoDir: string): Array<Record<string, unknown>> {
  const raw = fs.readFileSync(path.join(repoDir, 'docs/changelog/changelog.jsonl'), 'utf8');
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    }
  }
});

describe('docs & roadmap auto-sync pipeline', () => {
  it('work:ship --phase records phase metadata and docs:build auto-syncs roadmap, context stage/metrics, and llms.txt idempotently', async () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sidra-docs-sync-'));
    tempDirs.push(repo);

    await gitAsync(repo, ['init']);
    await gitAsync(repo, ['checkout', '-b', 'main']);
    await gitAsync(repo, ['config', '--local', 'user.name', 'sidra-dev']);
    await gitAsync(repo, ['config', '--local', 'user.email', 'dev@sidra.local']);
    await gitAsync(repo, ['config', '--local', 'core.autocrlf', 'false']);
    await gitAsync(repo, ['config', '--local', 'core.hooksPath', '.githooks']);

    fs.mkdirSync(path.join(repo, '.githooks'), { recursive: true });
    fs.copyFileSync(HOOK_SRC_PATH, path.join(repo, '.githooks', 'commit-msg'));

    writeFile(
      repo,
      'package.json',
      JSON.stringify({ name: 'sidra-temp', private: true, version: '0.0.0' }, null, 2) + '\n',
    );
    writeFile(
      repo,
      'docs/changelog/changelog.jsonl',
      JSON.stringify({
        id: 'CHG-20261120-001',
        version: 'v0.0.0',
        date: '2026-11-20',
        type: 'chore',
        area: ['init'],
        summary: 'Initial baseline',
        files: ['package.json'],
        specs: [],
        verified: 'npm run verify',
      }) + '\n',
    );
    writeFile(repo, '.test-helpers/ok.mjs', 'process.exit(0);\n');
    writeFile(repo, 'AGENTS.md', '# Agents\n');
    writeFile(repo, 'docs/README.md', '---\ntitle: Docs\nstatus: done\nupdated: 2026-11-24\nsummary: Root\n---\n\n# Docs\n');
    writeFile(repo, 'docs/1-product/product.md', '---\ntitle: Product\nstatus: done\nupdated: 2026-11-24\nsummary: Product\n---\n\n# Product\n');
    writeFile(repo, 'docs/1-product/glossary.md', '---\ntitle: Glossary\nstatus: done\nupdated: 2026-11-24\nsummary: Glossary\n---\n\n# Glossary\n');
    writeFile(repo, 'docs/3-architecture/overview.md', '---\ntitle: Overview\nstatus: done\nupdated: 2026-11-24\nsummary: Overview\n---\n\n# Overview\n');
    writeFile(repo, 'docs/3-architecture/data-and-security.md', '---\ntitle: Data\nstatus: done\nupdated: 2026-11-24\nsummary: Data\n---\n\n# Data\n');
    writeFile(
      repo,
      'docs/2-specs/share-access-versions.md',
      [
        '---',
        'title: Share Access Versions',
        'status: done',
        'updated: 2026-11-24',
        'summary: Share drawer & hierarchical publish',
        'domain: collaboration',
        'phases: ["5E"]',
        'code:',
        '  - src/feature.ts',
        'tests:',
        '  - src/feature.test.ts',
        'decisions:',
        '  - "0001"',
        '---',
        '',
        '### Acceptance Criteria',
        '1. `AC-1`: Sync works.',
        '',
        '### Code Anchors',
        '- `src/feature.ts`',
        '',
      ].join('\n'),
    );
    writeFile(
      repo,
      'docs/context.md',
      [
        '---',
        'title: Temp Context',
        'version: 0.0.0',
        'stage: stage_1_partner',
        'branch: main',
        'status: partial',
        'updated: 2026-11-20',
        'summary: Temp repo context',
        '---',
        '',
        '# Context',
        '',
        '<!-- GENERATED:START:ACTIVE_METRICS -->',
        '- **App Version:** `0.0.0`',
        '<!-- GENERATED:END:ACTIVE_METRICS -->',
        '',
      ].join('\n'),
    );
    writeFile(
      repo,
      'docs/1-product/roadmap.md',
      [
        '---',
        'title: Temp Roadmap',
        'status: partial',
        'updated: 2026-11-20',
        'summary: Temp roadmap',
        '---',
        '',
        '# Temp Roadmap',
        '',
        '## 1. Standar',
        'Aturan fase.',
        '',
        '## 2. DAG',
        '```mermaid',
        'flowchart LR',
        '    P5E["5E · v0.5.7 (MANDATORY)<br/>Share"] --> P5F["5F · v0.5.8 (MANDATORY)<br/>i18n"]',
        '```',
        '',
        '## 3. Phases',
        '### 3A. Fondasi Terpasang (`SHIPPED`)',
        '| Fase | Target Versi | Stage | Tier & Status | Prasyarat | Ringkasan & Spec Kunci |',
        '| :---: | :---: | :---: | :---: | :---: | :--- |',
        '| `0A` | `v0.0.0` | `stage_1` | **`SHIPPED`** (`done`) | `—` | Init |',
        '',
        '### 3B. Peta Eksekusi Aktif & Mendatang (`MANDATORY | RECOMMENDED | OPTIONAL`)',
        '| Fase | Target Versi | Stage | Tier & Status | Prasyarat | Ringkasan & Spec Kunci |',
        '| :---: | :---: | :---: | :---: | :---: | :--- |',
        '| `5E` | `v0.5.7` | `stage_2` | **`MANDATORY`** (`planned`) | `0A` | Share drawer |',
        '| `5F` | `v0.5.8` | `stage_2` | **`MANDATORY`** (`planned`) | `5E` | i18n parity |',
        '',
        '## 4. Deliverables',
        '- **`5E` (`v0.5.7`):** Share drawer deliverable',
        '',
        '## 5. Status Specs',
        '<!-- GENERATED:START:FEATURE_STATUS_TABLE -->',
        '<!-- GENERATED:END:FEATURE_STATUS_TABLE -->',
        '',
      ].join('\n'),
    );

    await gitAsync(repo, ['add', '-A']);
    await gitAsync(repo, ['commit', '-m', 'chore(docs): seed roadmap fixture']);

    const startRes = await runNodeScriptAsync(
      repo,
      path.join(VERSION_SCRIPTS_DIR, 'work-start.mjs'),
      ['--type', 'feat', '--slug', 'phase-5e'],
    );
    expect(startRes.ok, startRes.stderr || startRes.stdout).toBe(true);

    writeFile(repo, 'src/feature.ts', 'export const ok = true;\n');
    writeFile(repo, 'src/feature.test.ts', 'export const tested = true;\n');
    await gitAsync(repo, ['add', '-A']);
    await gitAsync(repo, ['commit', '-m', 'feat(collab): add hierarchical publish']);

    const buildScriptPosix = DOCS_BUILD_SCRIPT.replace(/\\/g, '/');
    const shipRes = await runNodeScriptAsync(
      repo,
      path.join(VERSION_SCRIPTS_DIR, 'work-ship.mjs'),
      [
        '--type',
        'feat',
        '--version',
        '0.5.7',
        '--phase',
        '5E',
        '--area',
        'collaboration',
        '--specs',
        'docs/2-specs/share-access-versions.md',
        '--summary',
        'Ship hierarchical publishing drawer',
      ],
      { SIDRA_DOCS_BUILD_CMD: `node "${buildScriptPosix}"` },
    );
    expect(shipRes.ok, shipRes.stderr || shipRes.stdout).toBe(true);

    const entries = readChangelogLines(repo);
    const shippedEntry = entries[entries.length - 1];
    expect(shippedEntry.version).toBe('v0.5.7');
    expect(shippedEntry.phase).toBe('5E');

    const roadmapAfter = fs.readFileSync(path.join(repo, 'docs/1-product/roadmap.md'), 'utf8');
    expect(roadmapAfter).toContain('P5E["5E · v0.5.7 (SHIPPED)<br/>Share"]');
    expect(roadmapAfter).toContain('P5F["5F · v0.5.8 (MANDATORY)<br/>i18n"]');
    expect(roadmapAfter).toContain('- **`5E` (`v0.5.7` · `SHIPPED`):** Share drawer deliverable');

    const sec3aBlock = roadmapAfter.slice(
      roadmapAfter.indexOf('### 3A.'),
      roadmapAfter.indexOf('### 3B.'),
    );
    const sec3bBlock = roadmapAfter.slice(
      roadmapAfter.indexOf('### 3B.'),
      roadmapAfter.indexOf('## 4.'),
    );
    expect(sec3aBlock).toContain('| `5E` | `v0.5.7` | `stage_2` | **`SHIPPED`** (`done`) | `0A` | Share drawer |');
    expect(sec3bBlock).not.toMatch(/^\|\s*`5E`\s*\|/m);
    expect(sec3bBlock).toContain('| `5F` | `v0.5.8` |');

    const orderPositions = [
      '# Temp Roadmap',
      '## 1. Standar',
      '## 2. DAG',
      '## 3. Phases',
      '### 3A.',
      '### 3B.',
      '## 4. Deliverables',
      '## 5. Status Specs',
    ].map((heading) => roadmapAfter.indexOf(heading));
    for (let i = 1; i < orderPositions.length; i += 1) {
      expect(orderPositions[i]).toBeGreaterThan(orderPositions[i - 1]);
    }

    const ctxAfter = fs.readFileSync(path.join(repo, 'docs/context.md'), 'utf8');
    expect(ctxAfter).toContain('version: 0.5.7');
    expect(ctxAfter).toContain('stage: stage_2_community_beta');
    expect(ctxAfter).toContain('Next Active Phase:** `5F` (`v0.5.8`)');

    const llmsAfter = fs.readFileSync(path.join(repo, 'llms.txt'), 'utf8');
    expect(llmsAfter).toContain('(v0.0.0 -> v1.0.0)');
    expect(llmsAfter).not.toContain('v020-v100-rearchitecture-plan.md');

    // Re-running docs:build must be 100% idempotent
    const rebuildRes = await runNodeScriptAsync(repo, DOCS_BUILD_SCRIPT);
    expect(rebuildRes.ok, rebuildRes.stderr || rebuildRes.stdout).toBe(true);
    expect(fs.readFileSync(path.join(repo, 'docs/1-product/roadmap.md'), 'utf8')).toBe(roadmapAfter);
    expect(fs.readFileSync(path.join(repo, 'docs/context.md'), 'utf8')).toBe(ctxAfter);
  }, 30_000);
});
