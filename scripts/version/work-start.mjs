import {
  WORK_START_TYPES,
  assertCleanWorkingTree,
  assertLocalSidraAuthor,
  branchExists,
  parseCliArgs,
  runGit,
  sanitizeSlug,
} from './lib.mjs';

function main() {
  const opts = parseCliArgs(process.argv.slice(2), {
    type: '',
    slug: '',
    from: 'main',
  });

  if (!WORK_START_TYPES.has(opts.type)) {
    throw new Error(
      `Invalid or missing --type "${opts.type}". Allowed: ${[...WORK_START_TYPES].join(', ')}.`,
    );
  }

  const cwd = process.cwd();
  assertLocalSidraAuthor(cwd);
  assertCleanWorkingTree(cwd, 'Commit or stash changes before starting a new work branch.');

  const slug = sanitizeSlug(opts.slug);
  const baseBranch = opts.from || 'main';
  if (!branchExists(baseBranch, cwd)) {
    throw new Error(`Base branch "${baseBranch}" does not exist.`);
  }

  const branchName = `${opts.type}/${slug}`;
  if (branchExists(branchName, cwd)) {
    throw new Error(`Branch "${branchName}" already exists.`);
  }

  runGit(['checkout', baseBranch], { cwd, stdio: 'inherit' });
  runGit(['checkout', '-b', branchName], { cwd, stdio: 'inherit' });

  console.log(
    `[work:start] Created and switched to "${branchName}" from "${baseBranch}".`,
  );
  console.log(
    `[work:start] "${baseBranch}", docs/, and package.json remain untouched until you run work:ship or exp:abort.`,
  );
}

try {
  main();
} catch (err) {
  console.error('[work:start] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
