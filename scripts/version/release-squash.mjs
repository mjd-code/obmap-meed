import fs from 'node:fs';
import path from 'node:path';
import {
  SHIP_TYPES,
  applyReleaseMetadata,
  assertCleanWorkingTree,
  assertCommitNotPushed,
  assertLocalSidraAuthor,
  computeNextVersion,
  getCurrentBranch,
  getSemverTagsAtCommit,
  parseCliArgs,
  parseSpecsList,
  readPackageJson,
  runGit,
  runVerify,
  tagExists,
  updateContextFile,
  writePackageJson,
} from './lib.mjs';

function main() {
  const opts = parseCliArgs(
    process.argv.slice(2),
    {
      from: '',
      type: '',
      area: 'core',
      specs: '',
      summary: '',
      bump: '',
      version: '',
      verified: 'npm run verify',
      dryRun: false,
    },
    ['dry-run'],
  );

  const cwd = process.cwd();
  assertLocalSidraAuthor(cwd);

  const currentBranch = getCurrentBranch(cwd);
  if (currentBranch === 'HEAD') {
    throw new Error('Refusing release:squash in detached HEAD state.');
  }
  assertCleanWorkingTree(cwd, 'Commit or stash uncommitted changes before running release:squash.');

  if (!opts.from) {
    throw new Error('Missing required --from <base-ref> (e.g. --from v0.0.0).');
  }
  if (opts.type === 'exp') {
    throw new Error('Refusing --type exp in release:squash.');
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
  for (const specPath of specsList) {
    if (!fs.existsSync(path.join(cwd, specPath))) {
      throw new Error(`Spec path does not exist: ${specPath}`);
    }
  }

  const baseSha = runGit(['rev-parse', '--verify', `${opts.from}^{commit}`], { cwd });
  const origHead = runGit(['rev-parse', 'HEAD'], { cwd });
  if (baseSha === origHead) {
    throw new Error(`Nothing to squash: ${opts.from} is already HEAD.`);
  }

  const ancestorCheck = runGit(['merge-base', '--is-ancestor', baseSha, 'HEAD'], {
    cwd,
    allowFail: true,
  });
  if (!ancestorCheck.ok) {
    throw new Error(`Base ref "${opts.from}" is not an ancestor of HEAD.`);
  }

  const commits = runGit(['rev-list', `${baseSha}..HEAD`], { cwd })
    .split(/\r?\n/)
    .filter(Boolean);
  if (commits.length === 0) {
    throw new Error(`No commits found in range ${opts.from}..HEAD.`);
  }

  for (const sha of commits) {
    assertCommitNotPushed(sha, cwd);
  }

  const tagsToRemove = [];
  for (const sha of commits) {
    for (const tagName of getSemverTagsAtCommit(sha, cwd)) {
      const msgRes = runGit(['for-each-ref', '--format=%(contents)', `refs/tags/${tagName}`], {
        cwd,
        allowFail: true,
      });
      tagsToRemove.push({
        name: tagName,
        targetSha: sha,
        message: msgRes.ok && msgRes.stdout ? msgRes.stdout : tagName,
      });
    }
  }
  if (tagsToRemove.some((t) => t.name === 'v0.0.0')) {
    throw new Error('Refusing to remove baseline tag v0.0.0.');
  }

  const basePkg = JSON.parse(runGit(['show', `${baseSha}:package.json`], { cwd, trim: false }));
  const nextVersion = computeNextVersion(basePkg.version, {
    version: opts.version,
    type: opts.type,
    bump: opts.bump,
    branch: currentBranch,
  });
  const newTagName = `v${nextVersion}`;
  const removedTagNames = new Set(tagsToRemove.map((t) => t.name));
  if (tagExists(newTagName, cwd) && !removedTagNames.has(newTagName)) {
    throw new Error(`Target release tag ${newTagName} already exists outside squashed range.`);
  }

  if (opts.dryRun) {
    console.log('[release:squash] Dry run:');
    console.log(`  range: ${opts.from} (${baseSha.slice(0, 7)}) .. HEAD (${origHead.slice(0, 7)})`);
    console.log(`  commits to squash: ${commits.length}`);
    console.log(`  tags to remove: ${tagsToRemove.map((t) => t.name).join(', ') || '(none)'}`);
    console.log(`  target release: ${newTagName} (from base ${basePkg.version})`);
    return;
  }

  const baseChangelogRes = runGit(['show', `${baseSha}:docs/changelog/changelog.jsonl`], {
    cwd,
    allowFail: true,
    trim: false,
  });

  try {
    runGit(['reset', '--soft', baseSha], { cwd, stdio: 'inherit' });

    const curPkg = readPackageJson(cwd);
    curPkg.version = basePkg.version;
    writePackageJson(cwd, curPkg);
    updateContextFile(cwd, { version: basePkg.version });

    const jsonlPath = path.join(cwd, 'docs', 'changelog', 'changelog.jsonl');
    fs.mkdirSync(path.dirname(jsonlPath), { recursive: true });
    let baseChangelogContent = baseChangelogRes.ok ? baseChangelogRes.stdout : '';
    if (baseChangelogContent.length > 0 && !baseChangelogContent.endsWith('\n')) {
      baseChangelogContent += '\n';
    }
    fs.writeFileSync(jsonlPath, baseChangelogContent, 'utf8');

    for (const t of tagsToRemove) {
      runGit(['tag', '-d', t.name], { cwd, stdio: 'inherit' });
    }

    const { tagName, entry, commitMsg, scope } = applyReleaseMetadata({
      cwd,
      type: opts.type,
      area: opts.area,
      specs: opts.specs,
      summary: trimmedSummary,
      bump: opts.bump,
      version: opts.version,
      verified: opts.verified,
    });

    runVerify(cwd);

    runGit(['add', '-A'], { cwd, stdio: 'inherit' });
    runGit(['commit', '-m', commitMsg], { cwd, stdio: 'inherit' });
    runGit(['tag', '-a', tagName, '-m', `${opts.type}(${scope}): ${entry.summary}`], {
      cwd,
      stdio: 'inherit',
    });

    console.log(
      `[release:squash] Squashed ${commits.length} local commit(s) into clean release ${tagName} (no git push).`,
    );
  } catch (err) {
    runGit(['reset', '--hard', origHead], { cwd, allowFail: true });
    runGit(['clean', '-fd'], { cwd, allowFail: true });
    for (const t of tagsToRemove) {
      if (!tagExists(t.name, cwd)) {
        runGit(['tag', '-a', t.name, t.targetSha, '-m', t.message], { cwd, allowFail: true });
      }
    }
    throw err;
  }
}

try {
  main();
} catch (err) {
  console.error('[release:squash] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
}
