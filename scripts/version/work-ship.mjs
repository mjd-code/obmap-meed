import fs from 'node:fs';
import path from 'node:path';
import {
  SHIP_TYPES,
  applyReleaseMetadata,
  assertCleanWorkingTree,
  assertLocalSidraAuthor,
  branchExists,
  getCurrentBranch,
  getWorkingTreeChanges,
  parseCliArgs,
  parseSpecsList,
  runGit,
  runVerify,
} from './lib.mjs';

function cleanupSquashMsg(cwd) {
  const gitDirRes = runGit(['rev-parse', '--git-dir'], { cwd, allowFail: true });
  if (!gitDirRes.ok || !gitDirRes.stdout) return;
  const gitDir = path.isAbsolute(gitDirRes.stdout)
    ? gitDirRes.stdout
    : path.resolve(cwd, gitDirRes.stdout);
  fs.rmSync(path.join(gitDir, 'SQUASH_MSG'), { force: true });
}

function main() {
  const opts = parseCliArgs(
    process.argv.slice(2),
    {
      type: '',
      area: 'core',
      specs: '',
      phase: '',
      summary: '',
      bump: '',
      version: '',
      verified: 'npm run verify',
      target: 'main',
      keepBranch: false,
    },
    ['keep-branch'],
  );

  const cwd = process.cwd();
  assertLocalSidraAuthor(cwd);

  const target = opts.target || 'main';
  const origBranch = getCurrentBranch(cwd);
  if (origBranch === 'HEAD') {
    throw new Error('Refusing work:ship in detached HEAD state.');
  }
  if (origBranch === target) {
    throw new Error(`Already on "${target}". Run work:ship from a work branch (e.g. feat/*, exp/*, fix/*).`);
  }

  assertCleanWorkingTree(cwd, 'Commit your work on the branch before running work:ship.');

  if (opts.type === 'exp') {
    throw new Error(
      'Refusing --type exp when shipping to main. Promote experiments with --type feat (or fix/refactor/chore) and provide --specs.',
    );
  }
  if (!SHIP_TYPES.has(opts.type)) {
    throw new Error(
      `Invalid or missing --type "${opts.type}". Allowed: ${[...SHIP_TYPES].join(', ')}.`,
    );
  }

  const trimmedSummary = String(opts.summary ?? '').trim();
  if (trimmedSummary.length < 5 || trimmedSummary.length > 280) {
    throw new Error('--summary must be between 5 and 280 characters.');
  }

  const specsList = parseSpecsList(opts.specs);
  if (origBranch.startsWith('exp/') && specsList.length === 0) {
    throw new Error(
      `Experiment branch "${origBranch}" cannot be shipped without at least one canonical spec path in --specs.`,
    );
  }
  for (const specPath of specsList) {
    if (!fs.existsSync(path.join(cwd, specPath))) {
      throw new Error(`Spec path does not exist on branch "${origBranch}": ${specPath}`);
    }
  }

  if (!branchExists(target, cwd)) {
    throw new Error(`Target branch "${target}" does not exist.`);
  }
  const aheadCount = Number(runGit(['rev-list', '--count', `${target}..${origBranch}`], { cwd }));
  if (!Number.isFinite(aheadCount) || aheadCount <= 0) {
    throw new Error(`Branch "${origBranch}" has no commits ahead of "${target}".`);
  }

  const targetBefore = runGit(['rev-parse', target], { cwd });
  runGit(['checkout', target], { cwd, stdio: 'inherit' });

  let shippedTag = '';
  try {
    assertCleanWorkingTree(cwd, `Target branch "${target}" must be clean before shipping.`);
    runGit(['merge', '--squash', origBranch], { cwd, stdio: 'inherit' });

    if (getWorkingTreeChanges(cwd).length === 0) {
      throw new Error(`Squashing "${origBranch}" into "${target}" produced zero net changes.`);
    }

    const { tagName, entry, commitMsg, scope } = applyReleaseMetadata({
      cwd,
      type: opts.type,
      area: opts.area,
      specs: opts.specs,
      phase: opts.phase,
      summary: trimmedSummary,
      bump: opts.bump,
      version: opts.version,
      verified: opts.verified,
      branchOverride: target,
    });

    runVerify(cwd);

    runGit(['add', '-A'], { cwd, stdio: 'inherit' });
    runGit(['commit', '-m', commitMsg], { cwd, stdio: 'inherit' });
    runGit(['tag', '-a', tagName, '-m', `${opts.type}(${scope}): ${entry.summary}`], {
      cwd,
      stdio: 'inherit',
    });
    shippedTag = tagName;
  } catch (err) {
    cleanupSquashMsg(cwd);
    runGit(['reset', '--hard', targetBefore], { cwd, allowFail: true });
    runGit(['clean', '-fd'], { cwd, allowFail: true });
    runGit(['checkout', origBranch], { cwd, allowFail: true });
    throw err;
  }

  if (!opts.keepBranch) {
    runGit(['branch', '-D', origBranch], { cwd, stdio: 'inherit' });
  }

  console.log(
    `[work:ship] Squashed "${origBranch}" cleanly into "${target}" and released ${shippedTag} (local only, no git push).`,
  );
}

try {
  main();
} catch (err) {
  console.error('[work:ship] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
