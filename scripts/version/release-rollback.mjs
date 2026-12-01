import fs from 'node:fs';
import path from 'node:path';
import {
  assertCleanWorkingTree,
  assertCommitNotPushed,
  assertLocalSidraAuthor,
  getCurrentBranch,
  getSemverTagsAtCommit,
  parseCliArgs,
  readChangelogEntries,
  readPackageJson,
  runDocsBuild,
  runGit,
  updateContextFile,
  writeChangelogEntries,
  writePackageJson,
} from './lib.mjs';

function main() {
  const opts = parseCliArgs(
    process.argv.slice(2),
    {
      soft: false,
      hard: false,
      dryRun: false,
    },
    ['soft', 'hard', 'dry-run'],
  );

  if (opts.soft && opts.hard) {
    throw new Error('Cannot specify both --soft and --hard.');
  }

  const cwd = process.cwd();
  assertLocalSidraAuthor(cwd);

  const currentBranch = getCurrentBranch(cwd);
  if (currentBranch === 'HEAD') {
    throw new Error('Refusing release:rollback in detached HEAD state.');
  }
  assertCleanWorkingTree(cwd, 'Commit or stash uncommitted changes before rolling back a release.');

  const parentCheck = runGit(['rev-parse', '--verify', 'HEAD~1^{commit}'], { cwd, allowFail: true });
  if (!parentCheck.ok) {
    throw new Error('Cannot rollback initial commit (HEAD~1 does not exist).');
  }

  const headSha = runGit(['rev-parse', 'HEAD'], { cwd });
  assertCommitNotPushed(headSha, cwd);

  const tags = getSemverTagsAtCommit(headSha, cwd);
  if (tags.length === 0) {
    throw new Error(`HEAD commit ${headSha.slice(0, 7)} has no SemVer release tag to rollback.`);
  }
  if (tags.includes('v0.0.0')) {
    throw new Error('Refusing to rollback baseline release v0.0.0.');
  }

  const prevPkg = JSON.parse(runGit(['show', 'HEAD~1:package.json'], { cwd, trim: false }));
  const mode = opts.hard ? 'hard' : 'soft';

  if (opts.dryRun) {
    console.log('[release:rollback] Dry run:');
    console.log(`  commit: ${headSha.slice(0, 7)}`);
    console.log(`  tags to delete: ${tags.join(', ')}`);
    console.log(`  mode: ${mode}`);
    console.log(`  restored version: ${prevPkg.version}`);
    return;
  }

  for (const tag of tags) {
    runGit(['tag', '-d', tag], { cwd, stdio: 'inherit' });
  }

  if (opts.hard) {
    runGit(['reset', '--hard', 'HEAD~1'], { cwd, stdio: 'inherit' });
    console.log(
      `[release:rollback] Hard-reset release ${tags.join(', ')} back to ${prevPkg.version} (HEAD~1).`,
    );
    return;
  }

  runGit(['reset', '--soft', 'HEAD~1'], { cwd, stdio: 'inherit' });

  const curPkg = readPackageJson(cwd);
  curPkg.version = prevPkg.version;
  writePackageJson(cwd, curPkg);
  updateContextFile(cwd, { version: prevPkg.version });

  const tagSet = new Set(tags);
  const remaining = readChangelogEntries(cwd).filter((e) => !tagSet.has(e.version));
  if (remaining.length > 0) {
    writeChangelogEntries(cwd, remaining);
  } else {
    const prevJsonl = runGit(['show', 'HEAD~1:docs/changelog/changelog.jsonl'], {
      cwd,
      allowFail: true,
      trim: false,
    });
    if (prevJsonl.ok) {
      const jsonlPath = path.join(cwd, 'docs', 'changelog', 'changelog.jsonl');
      fs.mkdirSync(path.dirname(jsonlPath), { recursive: true });
      fs.writeFileSync(jsonlPath, prevJsonl.stdout, 'utf8');
    } else {
      writeChangelogEntries(cwd, []);
    }
  }

  runDocsBuild(cwd);

  const stagePaths = [
    'package.json',
    'docs/context.md',
    'docs/changelog/changelog.jsonl',
    'docs/changelog/CHANGELOG.md',
    'docs/_generated',
    'llms.txt',
    'src/global/config/version.generated.ts',
    'docs/1-product/roadmap.md',
  ].filter((rel) => fs.existsSync(path.join(cwd, rel)));

  if (stagePaths.length > 0) {
    runGit(['add', ...stagePaths], { cwd });
  }

  console.log(
    `[release:rollback] Soft-rolled back ${tags.join(', ')} to ${prevPkg.version}. Code changes remain staged.`,
  );
}

try {
  main();
} catch (err) {
  console.error('[release:rollback] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
