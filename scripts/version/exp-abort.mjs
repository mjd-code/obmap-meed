import {
  branchExists,
  getCurrentBranch,
  getWorkingTreeChanges,
  parseCliArgs,
  runGit,
  tagExists,
} from './lib.mjs';

function main() {
  const opts = parseCliArgs(
    process.argv.slice(2),
    {
      branch: '',
      target: 'main',
      archive: false,
      force: false,
    },
    ['archive', 'force'],
  );

  const cwd = process.cwd();
  const currentBranch = getCurrentBranch(cwd);
  const expBranch = opts.branch || currentBranch;
  const target = opts.target || 'main';

  if (!expBranch.startsWith('exp/')) {
    throw new Error(
      `Refusing exp:abort on "${expBranch}". Only exp/* branches can be aborted with this command.`,
    );
  }
  if (!branchExists(expBranch, cwd)) {
    throw new Error(`Experiment branch "${expBranch}" does not exist.`);
  }
  if (!branchExists(target, cwd)) {
    throw new Error(`Target branch "${target}" does not exist.`);
  }

  if (currentBranch === expBranch && getWorkingTreeChanges(cwd).length > 0) {
    if (opts.archive) {
      throw new Error(
        `Working tree on "${expBranch}" has uncommitted changes. Commit them first so --archive captures your experiment state.`,
      );
    }
    if (!opts.force) {
      throw new Error(
        `Working tree on "${expBranch}" has uncommitted changes. Commit/stash them or pass --force to discard.`,
      );
    }
    runGit(['reset', '--hard', 'HEAD'], { cwd, stdio: 'inherit' });
    runGit(['clean', '-fd'], { cwd, stdio: 'inherit' });
  }

  let archiveTag = '';
  if (opts.archive) {
    archiveTag = `archive/exp-${expBranch.slice(4)}`;
    if (tagExists(archiveTag, cwd)) {
      throw new Error(`Archive tag "${archiveTag}" already exists.`);
    }
    runGit(['tag', '-a', archiveTag, expBranch, '-m', `Archive aborted experiment: ${expBranch}`], {
      cwd,
      stdio: 'inherit',
    });
  }

  if (currentBranch === expBranch) {
    runGit(['checkout', target], { cwd, stdio: 'inherit' });
  }
  runGit(['branch', '-D', expBranch], { cwd, stdio: 'inherit' });

  const archiveNote = archiveTag ? ` (archived at tag "${archiveTag}")` : '';
  console.log(
    `[exp:abort] Deleted "${expBranch}"${archiveNote}. "${target}", docs/, and package.json remain untouched.`,
  );
}

try {
  main();
} catch (err) {
  console.error('[exp:abort] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
