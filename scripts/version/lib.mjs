import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { deriveReleaseStage, STRICT_PHASE_ID_RE } from '../docs/lib.mjs';

export const WORK_START_TYPES = new Set([
  'feat',
  'exp',
  'fix',
  'docs',
  'refactor',
  'test',
  'chore',
]);

export const SHIP_TYPES = new Set([
  'feat',
  'fix',
  'docs',
  'refactor',
  'test',
  'chore',
]);

const PATCH_RELEASE_TYPES = new Set([
  'fix',
  'docs',
  'refactor',
  'test',
  'chore',
  'perf',
  'style',
]);

function toCamelCase(raw) {
  return String(raw).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

/**
 * Parse CLI arguments supporting `--key value`, `--key=value`, and boolean flags.
 */
export function parseCliArgs(argv, defaults = {}, booleanFlags = []) {
  const opts = { ...defaults };
  const boolKeys = new Set();

  for (const [k, v] of Object.entries(defaults)) {
    if (typeof v === 'boolean') boolKeys.add(k);
  }
  for (const f of booleanFlags) {
    const clean = String(f).replace(/^--/, '');
    boolKeys.add(clean);
    boolKeys.add(toCamelCase(clean));
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (!arg.startsWith('--')) {
      throw new Error(`Unexpected positional argument: ${arg}`);
    }

    const eqIdx = arg.indexOf('=');
    if (eqIdx > 2) {
      const rawKey = arg.slice(2, eqIdx);
      const camelKey = toCamelCase(rawKey);
      const val = arg.slice(eqIdx + 1);
      const targetKey = camelKey in opts ? camelKey : rawKey in opts ? rawKey : null;
      if (!targetKey) throw new Error(`Unknown CLI flag: --${rawKey}`);
      opts[targetKey] = boolKeys.has(targetKey) ? val !== 'false' : val;
      continue;
    }

    const rawKey = arg.slice(2);
    const camelKey = toCamelCase(rawKey);
    const targetKey = camelKey in opts ? camelKey : rawKey in opts ? rawKey : null;

    if (!targetKey) {
      throw new Error(`Unknown CLI flag: --${rawKey}`);
    }

    if (boolKeys.has(targetKey)) {
      opts[targetKey] = true;
      continue;
    }

    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      throw new Error(`Missing value for flag: --${rawKey}`);
    }
    opts[targetKey] = next;
    i += 1;
  }

  return opts;
}

/**
 * Execute git safely using execFileSync with argument array (never shell-interpolated).
 */
export function runGit(args, { cwd = process.cwd(), stdio = 'pipe', allowFail = false, trim = true } = {}) {
  try {
    const out = execFileSync('git', args, { cwd, encoding: 'utf8', stdio });
    const text = String(out ?? '');
    const formatted = trim ? text.trim() : text;
    return allowFail ? { ok: true, stdout: formatted, stderr: '' } : formatted;
  } catch (err) {
    const stdoutText = String(err?.stdout ?? '');
    const stderrText = String(err?.stderr ?? err?.message ?? '');
    const stdout = trim ? stdoutText.trim() : stdoutText;
    const stderr = trim ? stderrText.trim() : stderrText;
    if (allowFail) {
      return { ok: false, stdout, stderr, status: err?.status ?? 1 };
    }
    const detail = stderr || stdout || err.message;
    throw new Error(`git ${args.join(' ')} failed: ${detail}`);
  }
}

export function runShell(cmd, { cwd = process.cwd(), stdio = 'inherit' } = {}) {
  return execSync(cmd, { cwd, encoding: 'utf8', stdio });
}

export function getCurrentBranch(cwd = process.cwd()) {
  return runGit(['rev-parse', '--abbrev-ref', 'HEAD'], { cwd });
}

export function getWorkingTreeChanges(cwd = process.cwd()) {
  const raw = runGit(['status', '--porcelain'], { cwd, trim: false });
  return raw.split(/\r?\n/).filter((line) => line.length > 0);
}

export function assertCleanWorkingTree(cwd = process.cwd(), hint = '') {
  const changes = getWorkingTreeChanges(cwd);
  if (changes.length > 0) {
    const preview = changes.slice(0, 5).join(', ');
    const extra = changes.length > 5 ? ` (+${changes.length - 5} more)` : '';
    const suffix = hint ? ` ${hint}` : '';
    throw new Error(
      `Working tree is not clean (${changes.length} change(s): ${preview}${extra}).${suffix}`,
    );
  }
}

export function assertLocalSidraAuthor(cwd = process.cwd()) {
  const res = runGit(['config', '--local', 'user.name'], { cwd, allowFail: true });
  const localUser = res.ok ? res.stdout : '';
  if (localUser !== 'sidra-dev') {
    throw new Error(`Local git user.name must be "sidra-dev" (found "${localUser}"). Run: npm run git:setup`);
  }
}

/**
 * Offline guard against rewriting commits already reachable from remote-tracking branches.
 */
export function assertCommitNotPushed(ref, cwd = process.cwd()) {
  const sha = runGit(['rev-parse', '--verify', `${ref}^{commit}`], { cwd });
  const res = runGit(['branch', '-r', '--contains', sha], { cwd, allowFail: true });
  if (!res.ok) return sha;
  const remoteBranches = res.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (remoteBranches.length > 0) {
    throw new Error(
      `Refusing to rewrite pushed commit ${sha.slice(0, 7)} (reachable from remote-tracking branch(es): ${remoteBranches.join(', ')}).`,
    );
  }
  return sha;
}

export function sanitizeSlug(raw) {
  const slug = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length < 2) {
    throw new Error(`Invalid slug "${raw}": must contain at least 2 alphanumeric characters.`);
  }
  return slug;
}

export function computeNextVersion(current, { version = '', type = '', bump = '', branch = '' } = {}) {
  if (version) {
    if (!/^\d+\.\d+\.\d+(\.\d+)?(-[a-z0-9.-]+)?$/i.test(version)) {
      throw new Error(`Invalid explicit SemVer version: ${version}`);
    }
    return version;
  }

  const baseMatch = String(current ?? '').match(/^(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!baseMatch) {
    throw new Error(`Invalid current version in package.json: ${current}`);
  }
  let major = Number(baseMatch[1]);
  let minor = Number(baseMatch[2]);
  let patch = Number(baseMatch[3]);
  const currentSub = baseMatch[4] !== undefined ? Number(baseMatch[4]) : 0;

  if (type === 'exp' || bump === 'prerelease') {
    const rawSlug = branch.startsWith('exp/') ? branch.slice(4) : branch;
    const slug = rawSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'exp';
    const preMatch = current.match(new RegExp(`-exp\\.${slug}\\.(\\d+)$`));
    const nextNum = preMatch ? Number(preMatch[1]) + 1 : 1;
    return `${major}.${minor}.${patch}-exp.${slug}.${nextNum}`;
  }

  const bumpMode =
    bump ||
    (type === 'feat' ? 'minor' : PATCH_RELEASE_TYPES.has(type) ? 'patch' : '');

  if (bumpMode === 'sub' || bumpMode === 'subversion') {
    return `${major}.${minor}.${patch}.${currentSub + 1}`;
  }

  if (bumpMode === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (bumpMode === 'minor') {
    minor += 1;
    patch = 0;
  } else if (bumpMode === 'patch') {
    patch += 1;
  } else {
    throw new Error(
      'Provide --type <feat|fix|docs|refactor|test|chore|exp> or --bump <major|minor|patch|sub> or --version <X.Y.Z[.N]>.',
    );
  }
  return `${major}.${minor}.${patch}`;
}

export function readPackageJson(cwd = process.cwd()) {
  const pkgPath = path.join(cwd, 'package.json');
  return JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
}

export function writePackageJson(cwd = process.cwd(), pkg) {
  const pkgPath = path.join(cwd, 'package.json');
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
}

export function updateContextFile(cwd = process.cwd(), { version, branch, updated, stage } = {}) {
  const filePath = path.join(cwd, 'docs', 'context.md');
  if (!fs.existsSync(filePath)) return false;
  let content = fs.readFileSync(filePath, 'utf8');
  if (version !== undefined) {
    content = content.replace(/^version:\s*.*$/m, `version: ${version}`);
  }
  const effectiveStage =
    stage ?? (version !== undefined ? deriveReleaseStage(version) : undefined);
  if (effectiveStage !== undefined) {
    content = content.replace(/^stage:\s*.*$/m, `stage: ${effectiveStage}`);
  }
  if (branch !== undefined) {
    content = content.replace(/^branch:\s*.*$/m, `branch: ${branch}`);
  }
  if (updated !== undefined) {
    content = content.replace(/^updated:\s*.*$/m, `updated: ${updated}`);
  }
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

export function readChangelogEntries(cwd = process.cwd()) {
  const jsonlPath = path.join(cwd, 'docs', 'changelog', 'changelog.jsonl');
  if (!fs.existsSync(jsonlPath)) return [];
  const raw = fs.readFileSync(jsonlPath, 'utf8');
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      try {
        return JSON.parse(line);
      } catch (err) {
        throw new Error(`Invalid JSON on line ${idx + 1} of docs/changelog/changelog.jsonl: ${err.message}`);
      }
    });
}

export function writeChangelogEntries(cwd = process.cwd(), entries) {
  const jsonlPath = path.join(cwd, 'docs', 'changelog', 'changelog.jsonl');
  fs.mkdirSync(path.dirname(jsonlPath), { recursive: true });
  const body = entries.map((e) => JSON.stringify(e)).join('\n') + (entries.length ? '\n' : '');
  fs.writeFileSync(jsonlPath, body, 'utf8');
}

export function getSemverTagsAtCommit(sha, cwd = process.cwd()) {
  const raw = runGit(['tag', '--points-at', sha], { cwd });
  return raw
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter((t) => /^v\d+\.\d+\.\d+(\.\d+)?(-[a-z0-9.-]+)?$/i.test(t));
}

export function tagExists(tagName, cwd = process.cwd()) {
  return runGit(['rev-parse', '-q', '--verify', `refs/tags/${tagName}`], { cwd, allowFail: true }).ok;
}

export function branchExists(branchName, cwd = process.cwd()) {
  return runGit(['show-ref', '--verify', '--quiet', `refs/heads/${branchName}`], { cwd, allowFail: true }).ok;
}

export function runDocsBuild(cwd = process.cwd()) {
  runShell(process.env.SIDRA_DOCS_BUILD_CMD || 'npm run docs:build', { cwd, stdio: 'inherit' });
}

export function runDocsCheck(cwd = process.cwd()) {
  runShell(process.env.SIDRA_DOCS_CHECK_CMD || 'npm run docs:check', { cwd, stdio: 'inherit' });
}

export function runVerify(cwd = process.cwd()) {
  runShell(process.env.SIDRA_VERIFY_CMD || 'npm run verify', { cwd, stdio: 'inherit' });
}

export function parseSpecsList(specsRaw = '') {
  return String(specsRaw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractChangedPath(porcelainLine) {
  let filePath = porcelainLine.slice(3).trim();
  if (filePath.includes(' -> ')) {
    filePath = filePath.split(' -> ').pop().trim();
  }
  if (filePath.startsWith('"') && filePath.endsWith('"')) {
    filePath = filePath.slice(1, -1);
  }
  return filePath;
}

export function applyReleaseMetadata({
  cwd = process.cwd(),
  type,
  area = 'core',
  specs = '',
  phase = '',
  summary,
  bump = '',
  version = '',
  verified = 'npm run verify',
  branchOverride = '',
}) {
  if (!type) throw new Error('Missing --type (e.g. feat, fix, docs, refactor, test, chore, exp).');
  const trimmedSummary = String(summary ?? '').trim();
  if (trimmedSummary.length < 5) {
    throw new Error('Missing meaningful --summary (>= 5 chars).');
  }
  if (trimmedSummary.length > 280) {
    throw new Error(`--summary exceeds 280 characters (${trimmedSummary.length}).`);
  }

  const explicitPhase = String(phase ?? '').trim();
  if (explicitPhase && !STRICT_PHASE_ID_RE.test(explicitPhase)) {
    throw new Error(`Invalid --phase "${explicitPhase}". Expected <number><UPPER_LETTER> (e.g. 5E).`);
  }
  const summaryPhaseMatch = trimmedSummary.match(/\b[Ff]ase\s+(\d+[A-Z])\b/);
  const resolvedPhase = explicitPhase || (summaryPhaseMatch ? summaryPhaseMatch[1] : '');

  assertLocalSidraAuthor(cwd);

  const pkg = readPackageJson(cwd);
  const activeBranch = branchOverride || getCurrentBranch(cwd);
  const nextVersion = computeNextVersion(pkg.version, {
    version,
    type,
    bump,
    branch: activeBranch,
  });
  const tagName = `v${nextVersion}`;

  if (tagExists(tagName, cwd)) {
    throw new Error(`Release tag ${tagName} already exists.`);
  }

  const changedFiles = getWorkingTreeChanges(cwd).map(extractChangedPath);
  const today = new Date().toISOString().slice(0, 10);
  const dateCompact = today.replace(/-/g, '');

  // 1. Update package.json & docs/context.md
  pkg.version = nextVersion;
  writePackageJson(cwd, pkg);
  updateContextFile(cwd, {
    version: nextVersion,
    branch: activeBranch,
    updated: today,
    stage: deriveReleaseStage(nextVersion),
  });

  // 2. Append 1 entry to docs/changelog/changelog.jsonl
  const existingEntries = readChangelogEntries(cwd);
  const existingIds = new Set(existingEntries.map((e) => e.id));
  let seqNum = existingEntries.length + 1;
  let id = `CHG-${dateCompact}-${String(seqNum).padStart(3, '0')}`;
  while (existingIds.has(id)) {
    seqNum += 1;
    id = `CHG-${dateCompact}-${String(seqNum).padStart(3, '0')}`;
  }

  const areaList = String(area || 'core')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const entry = {
    id,
    version: tagName,
    ...(resolvedPhase ? { phase: resolvedPhase } : {}),
    date: today,
    type,
    area: areaList,
    summary: trimmedSummary,
    files: changedFiles.length ? changedFiles : ['package.json', 'docs/context.md'],
    specs: parseSpecsList(specs),
    verified,
  };
  writeChangelogEntries(cwd, [...existingEntries, entry]);

  // 3. Rebuild & validate docs
  runDocsBuild(cwd);
  runDocsCheck(cwd);

  const scope = (entry.area.join(',') || 'core').toLowerCase();
  const commitMsg = `${type}(${scope}): ${trimmedSummary} [${tagName}]`;

  return { nextVersion, tagName, entry, commitMsg, scope };
}
