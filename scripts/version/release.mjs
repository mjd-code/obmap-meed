import {
  applyReleaseMetadata,
  parseCliArgs,
  runGit,
} from './lib.mjs';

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
      noCommit: false,
      noTag: false,
    },
    ['no-commit', 'no-tag'],
  );

  const { tagName, entry, commitMsg } = applyReleaseMetadata({
    cwd: process.cwd(),
    type: opts.type,
    area: opts.area,
    specs: opts.specs,
    phase: opts.phase,
    summary: opts.summary,
    bump: opts.bump,
    version: opts.version,
    verified: opts.verified,
  });

  if (!opts.noCommit) {
    const scope = (entry.area.join(',') || 'core').toLowerCase();
    runGit(['add', '-A'], { stdio: 'inherit' });
    runGit(['commit', '-m', commitMsg], { stdio: 'inherit' });
    if (!opts.noTag) {
      runGit(['tag', '-a', tagName, '-m', `${opts.type}(${scope}): ${entry.summary}`], {
        stdio: 'inherit',
      });
    }
  }

  console.log(`[release] Completed local release ${tagName} (no git push executed).`);
}

try {
  main();
} catch (err) {
  console.error('[release] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
