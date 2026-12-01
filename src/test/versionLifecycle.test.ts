// @vitest-environment node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(TEST_DIR, '../..');
const VERSION_SCRIPTS_DIR = path.join(WORKSPACE_ROOT, 'scripts', 'version');
const HOOK_SRC_PATH = path.join(WORKSPACE_ROOT, '.githooks', 'commit-msg');

interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

const tempDirs: string[] = [];

function git(repoDir: string, args: string[]): string {
  return execFileSync('git', args, { cwd: repoDir, encoding: 'utf8', stdio: 'pipe' }).trim();
}

function runScript(
  repoDir: string,
  scriptName: string,
  args: string[] = [],
  extraEnv: Record<string, string> = {},
): RunResult {
  try {
    const stdout = execFileSync(
      process.execPath,
      [path.join(VERSION_SCRIPTS_DIR, scriptName), ...args],
      {
        cwd: repoDir,
        encoding: 'utf8',
        stdio: 'pipe',
        env: {
          ...process.env,
          SIDRA_DOCS_BUILD_CMD: 'node .test-helpers/build.mjs',
          SIDRA_DOCS_CHECK_CMD: 'node .test-helpers/ok.mjs',
          SIDRA_VERIFY_CMD: 'node .test-helpers/ok.mjs',
          ...extraEnv,
        },
      },
    );
    return { ok: true, stdout: String(stdout ?? ''), stderr: '' };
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

function readPkgVersion(repoDir: string): string {
  const raw = fs.readFileSync(path.join(repoDir, 'package.json'), 'utf8');
  return (JSON.parse(raw) as { version: string }).version;
}

function readChangelogLines(repoDir: string): Array<Record<string, unknown>> {
  const raw = fs.readFileSync(path.join(repoDir, 'docs/changelog/changelog.jsonl'), 'utf8');
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);
}

function createTempRepo(): string {
  const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sidra-lifecycle-'));
  tempDirs.push(repoDir);

  git(repoDir, ['init']);
  git(repoDir, ['checkout', '-b', 'main']);
  git(repoDir, ['config', '--local', 'user.name', 'sidra-dev']);
  git(repoDir, ['config', '--local', 'user.email', 'dev@sidra.local']);
  git(repoDir, ['config', '--local', 'core.autocrlf', 'false']);
  git(repoDir, ['config', '--local', 'core.hooksPath', '.githooks']);

  fs.mkdirSync(path.join(repoDir, '.githooks'), { recursive: true });
  fs.copyFileSync(HOOK_SRC_PATH, path.join(repoDir, '.githooks', 'commit-msg'));
  try {
    fs.chmodSync(path.join(repoDir, '.githooks', 'commit-msg'), 0o755);
  } catch {
    // Windows ignores POSIX permissions
  }

  writeFile(
    repoDir,
    'package.json',
    JSON.stringify({ name: 'sidra-temp', private: true, version: '0.0.0' }, null, 2) + '\n',
  );
  writeFile(
    repoDir,
    'docs/context.md',
    [
      '---',
      'title: Temp Context',
      'version: 0.0.0',
      'branch: main',
      'status: partial',
      'updated: 2026-11-20',
      'summary: Temp repo context',
      '---',
      '',
      '# Context',
      '',
    ].join('\n'),
  );
  writeFile(
    repoDir,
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
  writeFile(
    repoDir,
    '.test-helpers/build.mjs',
    [
      "import fs from 'node:fs';",
      "import path from 'node:path';",
      "const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));",
      "fs.mkdirSync(path.join('docs', '_generated'), { recursive: true });",
      "fs.writeFileSync(path.join('docs', '_generated', 'index.json'), JSON.stringify({ version: pkg.version }) + '\\n');",
      "fs.writeFileSync(path.join('docs', 'changelog', 'CHANGELOG.md'), '# Changelog v' + pkg.version + '\\n');",
      '',
    ].join('\n'),
  );
  writeFile(repoDir, '.test-helpers/ok.mjs', 'process.exit(0);\n');
  writeFile(repoDir, '.test-helpers/fail.mjs', 'console.error("simulated verify failure"); process.exit(1);\n');

  git(repoDir, ['add', '-A']);
  git(repoDir, ['commit', '-m', 'chore(init): baseline v0.0.0 [v0.0.0]']);
  git(repoDir, ['tag', '-a', 'v0.0.0', '-m', 'chore(init): baseline']);

  return repoDir;
}

function attachBareRemote(repoDir: string): string {
  const remoteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sidra-remote-'));
  tempDirs.push(remoteDir);
  git(remoteDir, ['init', '--bare']);
  git(repoDir, ['remote', 'add', 'origin', remoteDir]);
  git(repoDir, ['push', '-u', 'origin', 'main', '--tags']);
  return remoteDir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    }
  }
});

describe('version lifecycle scripts', () => {
  it('work:start creates feat/exp branches and enforces guards', () => {
    const repo = createTempRepo();

    const okFeat = runScript(repo, 'work-start.mjs', ['--type', 'feat', '--slug', 'Settings Hub!']);
    expect(okFeat.ok).toBe(true);
    expect(git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('feat/settings-hub');

    const dupFeat = runScript(repo, 'work-start.mjs', ['--type', 'feat', '--slug', 'settings-hub']);
    expect(dupFeat.ok).toBe(false);
    expect(dupFeat.stderr).toContain('already exists');

    git(repo, ['checkout', 'main']);
    const okExp = runScript(repo, 'work-start.mjs', ['--type', 'exp', '--slug', 'Canvas Dock']);
    expect(okExp.ok).toBe(true);
    expect(git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('exp/canvas-dock');

    const badType = runScript(repo, 'work-start.mjs', ['--type', 'invalid', '--slug', 'demo']);
    expect(badType.ok).toBe(false);

    const badSlug = runScript(repo, 'work-start.mjs', ['--type', 'fix', '--slug', '!']);
    expect(badSlug.ok).toBe(false);

    writeFile(repo, 'dirty.txt', 'uncommitted\n');
    const dirtyRes = runScript(repo, 'work-start.mjs', ['--type', 'fix', '--slug', 'dirty-check']);
    expect(dirtyRes.ok).toBe(false);
    expect(dirtyRes.stderr).toContain('not clean');
  }, 30_000);

  it('work:ship cleanly squashes multi-commit feat branch into v0.1.0 on main and deletes branch', () => {
    const repo = createTempRepo();
    expect(runScript(repo, 'work-start.mjs', ['--type', 'feat', '--slug', 'alpha-feature']).ok).toBe(true);

    writeFile(repo, 'src/alpha.ts', 'export const alpha = 1;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'feat(alpha): first wip step']);

    writeFile(repo, 'src/alpha.ts', 'export const alpha = 2;\n');
    writeFile(repo, 'src/alpha-extra.ts', 'export const extra = true;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'feat(alpha): second wip step']);

    const shipRes = runScript(repo, 'work-ship.mjs', [
      '--type',
      'feat',
      '--area',
      'alpha',
      '--summary',
      'Implement alpha feature cleanly',
    ]);
    expect(shipRes.ok).toBe(true);

    expect(git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('main');
    expect(readPkgVersion(repo)).toBe('0.1.0');
    expect(git(repo, ['tag', '-l'])).toContain('v0.1.0');
    expect(git(repo, ['rev-list', '--count', 'HEAD'])).toBe('2');
    expect(git(repo, ['branch', '--list', 'feat/alpha-feature'])).toBe('');

    const ctx = fs.readFileSync(path.join(repo, 'docs/context.md'), 'utf8');
    expect(ctx).toContain('version: 0.1.0');

    const entries = readChangelogLines(repo);
    expect(entries).toHaveLength(2);
    expect(entries[1].version).toBe('v0.1.0');
  }, 30_000);

  it('work:ship guards exp/* promotion until spec exists and type is promoted', () => {
    const repo = createTempRepo();
    expect(runScript(repo, 'work-start.mjs', ['--type', 'exp', '--slug', 'lens-proto']).ok).toBe(true);

    writeFile(repo, 'src/lens.ts', 'export const lens = "ok";\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'exp(lens): explore new lens layout']);

    const noSpecRes = runScript(repo, 'work-ship.mjs', [
      '--type',
      'feat',
      '--area',
      'workspace',
      '--summary',
      'Promote lens experiment',
    ]);
    expect(noSpecRes.ok).toBe(false);
    expect(noSpecRes.stderr).toContain('--specs');

    const expTypeRes = runScript(repo, 'work-ship.mjs', [
      '--type',
      'exp',
      '--area',
      'workspace',
      '--specs',
      'docs/2-specs/demo.md',
      '--summary',
      'Promote lens experiment',
    ]);
    expect(expTypeRes.ok).toBe(false);
    expect(expTypeRes.stderr).toContain('--type exp');

    const missingSpecRes = runScript(repo, 'work-ship.mjs', [
      '--type',
      'feat',
      '--area',
      'workspace',
      '--specs',
      'docs/2-specs/missing.md',
      '--summary',
      'Promote lens experiment',
    ]);
    expect(missingSpecRes.ok).toBe(false);
    expect(missingSpecRes.stderr).toContain('does not exist');

    writeFile(repo, 'docs/2-specs/demo.md', '# Demo Spec\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'docs(specs): add demo spec for experiment promotion']);

    const promoteRes = runScript(repo, 'work-ship.mjs', [
      '--type',
      'feat',
      '--area',
      'workspace',
      '--specs',
      'docs/2-specs/demo.md',
      '--summary',
      'Promote lens experiment to main',
    ]);
    expect(promoteRes.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.1.0');
    expect(readChangelogLines(repo)[1].specs).toEqual(['docs/2-specs/demo.md']);
  }, 30_000);

  it('work:ship atomically rolls back main and returns to branch when verify fails', () => {
    const repo = createTempRepo();
    expect(runScript(repo, 'work-start.mjs', ['--type', 'fix', '--slug', 'broken-verify']).ok).toBe(true);

    writeFile(repo, 'src/fix.ts', 'export const fixed = true;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'fix(core): candidate fix']);

    const failRes = runScript(
      repo,
      'work-ship.mjs',
      ['--type', 'fix', '--area', 'core', '--summary', 'Ship candidate fix'],
      { SIDRA_VERIFY_CMD: 'node .test-helpers/fail.mjs' },
    );
    expect(failRes.ok).toBe(false);
    expect(git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('fix/broken-verify');
    expect(git(repo, ['status', '--porcelain'])).toBe('');

    git(repo, ['checkout', 'main']);
    expect(readPkgVersion(repo)).toBe('0.0.0');
    expect(git(repo, ['rev-list', '--count', 'HEAD'])).toBe('1');
    expect(git(repo, ['tag', '-l']).split(/\r?\n/)).toEqual(['v0.0.0']);
    expect(fs.existsSync(path.join(repo, '.git', 'SQUASH_MSG'))).toBe(false);
  }, 30_000);

  it('exp:abort deletes or archives exp/* branches cleanly and protects main/feat/*', () => {
    const repo = createTempRepo();

    expect(runScript(repo, 'work-start.mjs', ['--type', 'feat', '--slug', 'keep-me']).ok).toBe(true);
    const refuseFeat = runScript(repo, 'exp-abort.mjs');
    expect(refuseFeat.ok).toBe(false);
    expect(refuseFeat.stderr).toContain('Only exp/*');
    git(repo, ['checkout', 'main']);
    git(repo, ['branch', '-D', 'feat/keep-me']);

    expect(runScript(repo, 'work-start.mjs', ['--type', 'exp', '--slug', 'throwaway']).ok).toBe(true);
    writeFile(repo, 'src/temp.ts', 'export const tmp = 1;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'exp(tmp): try layout']);

    const abortPlain = runScript(repo, 'exp-abort.mjs');
    expect(abortPlain.ok).toBe(true);
    expect(git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('main');
    expect(git(repo, ['branch', '--list', 'exp/throwaway'])).toBe('');
    expect(readPkgVersion(repo)).toBe('0.0.0');

    expect(runScript(repo, 'work-start.mjs', ['--type', 'exp', '--slug', 'archived-idea']).ok).toBe(true);
    writeFile(repo, 'src/idea.ts', 'export const idea = 1;\n');
    const dirtyArchive = runScript(repo, 'exp-abort.mjs', ['--archive']);
    expect(dirtyArchive.ok).toBe(false);
    expect(dirtyArchive.stderr).toContain('uncommitted changes');

    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'exp(idea): save snapshot']);
    const abortArchived = runScript(repo, 'exp-abort.mjs', ['--archive']);
    expect(abortArchived.ok).toBe(true);
    expect(git(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe('main');
    expect(git(repo, ['tag', '-l'])).toContain('archive/exp-archived-idea');
  }, 30_000);

  it('release:rollback supports dry-run, soft (preserving edits), hard, root guard, and remote guard', () => {
    const repo = createTempRepo();

    const rootGuard = runScript(repo, 'release-rollback.mjs');
    expect(rootGuard.ok).toBe(false);

    // Create a release commit with both a code file and a non-version package.json script edit
    writeFile(repo, 'src/feature.ts', 'export const feature = 1;\n');
    const pkgObj = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')) as Record<
      string,
      unknown
    >;
    pkgObj.description = 'Edited during release';
    fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify(pkgObj, null, 2) + '\n', 'utf8');

    expect(
      runScript(repo, 'release.mjs', [
        '--type',
        'fix',
        '--area',
        'core',
        '--summary',
        'Patch release for rollback test',
      ]).ok,
    ).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.0.1');

    const dryRun = runScript(repo, 'release-rollback.mjs', ['--dry-run']);
    expect(dryRun.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.0.1');
    expect(git(repo, ['tag', '-l'])).toContain('v0.0.1');

    const softRes = runScript(repo, 'release-rollback.mjs');
    expect(softRes.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.0.0');
    const afterSoftPkg = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')) as {
      description?: string;
    };
    expect(afterSoftPkg.description).toBe('Edited during release');
    expect(git(repo, ['tag', '-l']).split(/\r?\n/)).toEqual(['v0.0.0']);
    expect(readChangelogLines(repo)).toHaveLength(1);
    expect(fs.existsSync(path.join(repo, 'src/feature.ts'))).toBe(true);
    expect(git(repo, ['diff', '--cached', '--name-only'])).toContain('src/feature.ts');

    // Re-release as v0.0.1 then test --hard rollback
    expect(
      runScript(repo, 'release.mjs', [
        '--type',
        'fix',
        '--area',
        'core',
        '--summary',
        'Re-release for hard rollback test',
      ]).ok,
    ).toBe(true);
    const hardRes = runScript(repo, 'release-rollback.mjs', ['--hard']);
    expect(hardRes.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.0.0');
    expect(fs.existsSync(path.join(repo, 'src/feature.ts'))).toBe(false);

    // Pushed release must be refused by offline remote-tracking check
    writeFile(repo, 'src/pushed.ts', 'export const pushed = true;\n');
    expect(
      runScript(repo, 'release.mjs', [
        '--type',
        'fix',
        '--area',
        'core',
        '--summary',
        'Release pushed to remote',
      ]).ok,
    ).toBe(true);
    attachBareRemote(repo);

    const pushedRollback = runScript(repo, 'release-rollback.mjs');
    expect(pushedRollback.ok).toBe(false);
    expect(pushedRollback.stderr).toContain('pushed commit');
  }, 30_000);

  it('release:squash collapses multiple local releases into one clean version and blocks pushed commits', () => {
    const repo = createTempRepo();

    writeFile(repo, 'src/step1.ts', 'export const s1 = 1;\n');
    expect(
      runScript(repo, 'release.mjs', [
        '--type',
        'fix',
        '--area',
        'core',
        '--summary',
        'Local release one',
      ]).ok,
    ).toBe(true);

    writeFile(repo, 'src/step2.ts', 'export const s2 = 2;\n');
    expect(
      runScript(repo, 'release.mjs', [
        '--type',
        'fix',
        '--area',
        'core',
        '--summary',
        'Local release two',
      ]).ok,
    ).toBe(true);

    writeFile(repo, 'src/step3.ts', 'export const s3 = 3;\n');
    expect(
      runScript(repo, 'release.mjs', [
        '--type',
        'fix',
        '--area',
        'core',
        '--summary',
        'Local release three',
      ]).ok,
    ).toBe(true);

    expect(readPkgVersion(repo)).toBe('0.0.3');
    expect(git(repo, ['rev-list', '--count', 'HEAD'])).toBe('4');

    // Verify failure atomically restores original tags & commits
    const failedSquash = runScript(
      repo,
      'release-squash.mjs',
      [
        '--from',
        'v0.0.0',
        '--type',
        'feat',
        '--area',
        'core',
        '--summary',
        'Squashed milestone v0.1.0',
      ],
      { SIDRA_VERIFY_CMD: 'node .test-helpers/fail.mjs' },
    );
    expect(failedSquash.ok).toBe(false);
    expect(readPkgVersion(repo)).toBe('0.0.3');
    expect(git(repo, ['tag', '-l']).split(/\r?\n/)).toEqual(['v0.0.0', 'v0.0.1', 'v0.0.2', 'v0.0.3']);

    // Successful squash into v0.1.0
    const okSquash = runScript(repo, 'release-squash.mjs', [
      '--from',
      'v0.0.0',
      '--type',
      'feat',
      '--area',
      'core',
      '--summary',
      'Consolidate local fixes into milestone',
    ]);
    expect(okSquash.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.1.0');
    expect(git(repo, ['rev-list', '--count', 'HEAD'])).toBe('2');
    expect(git(repo, ['tag', '-l']).split(/\r?\n/)).toEqual(['v0.0.0', 'v0.1.0']);
    expect(fs.existsSync(path.join(repo, 'src/step1.ts'))).toBe(true);
    expect(fs.existsSync(path.join(repo, 'src/step2.ts'))).toBe(true);
    expect(fs.existsSync(path.join(repo, 'src/step3.ts'))).toBe(true);

    const entries = readChangelogLines(repo);
    expect(entries).toHaveLength(2);
    expect(entries[1].version).toBe('v0.1.0');

    // Remote-pushed guard blocks squashing pushed releases
    attachBareRemote(repo);
    const pushedSquash = runScript(repo, 'release-squash.mjs', [
      '--from',
      'v0.0.0',
      '--type',
      'feat',
      '--area',
      'core',
      '--summary',
      'Should be blocked after push',
    ]);
    expect(pushedSquash.ok).toBe(false);
    expect(pushedSquash.stderr).toContain('pushed commit');
  }, 30_000);

  it('work:ship --bump sub increments 4-segment off-roadmap sub-versions (0.5.7 -> 0.5.7.1 -> 0.5.7.2) without touching minor milestone', () => {
    const repo = createTempRepo();
    writeFile(
      repo,
      'package.json',
      JSON.stringify({ name: 'sidra-temp', private: true, version: '0.5.7' }, null, 2) + '\n',
    );
    writeFile(
      repo,
      'docs/context.md',
      [
        '---',
        'title: Temp Context',
        'version: 0.5.7',
        'branch: main',
        'status: partial',
        'updated: 2026-11-24',
        'summary: Temp repo context',
        '---',
        '',
        '# Context',
        '',
      ].join('\n'),
    );
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'chore(init): set base to v0.5.7']);
    git(repo, ['tag', '-a', 'v0.5.7', '-m', 'Release v0.5.7']);

    // Sub-version 1: 0.5.7 -> 0.5.7.1
    expect(runScript(repo, 'work-start.mjs', ['--type', 'feat', '--slug', 'sub-one']).ok).toBe(true);
    writeFile(repo, 'src/sub1.ts', 'export const sub1 = 1;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'feat(core): first off-roadmap sub-version']);
    const ship1 = runScript(repo, 'work-ship.mjs', [
      '--type',
      'feat',
      '--bump',
      'sub',
      '--area',
      'core',
      '--summary',
      'Ship first off-roadmap sub-version',
    ]);
    expect(ship1.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.5.7.1');
    expect(git(repo, ['tag', '-l', 'v0.5.7.1'])).toBe('v0.5.7.1');

    // Sub-version 2: 0.5.7.1 -> 0.5.7.2
    expect(runScript(repo, 'work-start.mjs', ['--type', 'feat', '--slug', 'sub-two']).ok).toBe(true);
    writeFile(repo, 'src/sub2.ts', 'export const sub2 = 2;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'feat(core): second off-roadmap sub-version']);
    const ship2 = runScript(repo, 'work-ship.mjs', [
      '--type',
      'feat',
      '--bump',
      'sub',
      '--area',
      'core',
      '--summary',
      'Ship second off-roadmap sub-version',
    ]);
    expect(ship2.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.5.7.2');
    expect(git(repo, ['tag', '-l', 'v0.5.7.2'])).toBe('v0.5.7.2');

    // Next patch release drops sub segment cleanly: 0.5.7.2 -> 0.5.8
    expect(runScript(repo, 'work-start.mjs', ['--type', 'fix', '--slug', 'patch-next']).ok).toBe(true);
    writeFile(repo, 'src/fix.ts', 'export const fixed = true;\n');
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-m', 'fix(core): patch release after sub-versions']);
    const ship3 = runScript(repo, 'work-ship.mjs', [
      '--type',
      'fix',
      '--area',
      'core',
      '--summary',
      'Ship patch release after sub-versions',
    ]);
    expect(ship3.ok).toBe(true);
    expect(readPkgVersion(repo)).toBe('0.5.8');
  }, 30_000);
});
