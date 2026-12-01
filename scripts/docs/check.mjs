import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  buildAdrPrefixMap,
  collectShippedPhases,
  extractRelativeLinks,
  extractRoadmapSection3Rows,
  getActiveDocFiles,
  getAdrFiles,
  getArchivedV1Files,
  getSpecFiles,
  parseFrontmatter,
  readChangelogEntries,
  readPackageJson,
  resolveDocRef,
  runGit,
  toPosix,
  toStringArray,
  walkFiles,
} from './lib.mjs';

const VALID_STATUSES = new Set(['idea', 'planned', 'partial', 'done', 'deprecated']);
const PHASE_ID_RE = /^\d+[A-Z]$/;
const EXPECTED_SPECS = [
  'workspace-modes',
  'canvas-and-views',
  'study-mode',
  'settings-hub',
  'sidra-config',
  'share-access-versions',
  'editor',
  'graph-engine',
  'workspace-chrome',
  'vault-storage',
  'sync',
  'auth-and-roles',
  'explore',
  'profile',
  'dashboard',
  'templates-and-i18n',
  'onboarding',
  'billing',
  'ai',
  'sdk-and-themes',
  'media-and-annotations',
  'learning-tools',
  'achievements-and-badges',
];

const BANNED_PATTERNS = [
  { name: 'obmap', re: /obmap/i },
  { name: 'vite_react_shadcn_ts', re: /vite_react_shadcn_ts/ },
  { name: '.vk/', re: /\.vk\// },
  { name: '@vk/sdk', re: /@vk\/sdk/ },
  { name: 'VkConfigDB', re: /VkConfigDB/ },
  { name: '.app/config.json', re: /\.app\/config\.json/ },
  { name: '@app/sdk', re: /@app\/sdk/ },
  { name: '--vk-', re: /--vk-/ },
  { name: 'vk-text-', re: /vk-text-/ },
  { name: 'Helicopter View', re: /Helicopter View/i },
  { name: '/p/:username', re: /\/p\/:username/ },
  { name: 'vk_', re: /\bvk_/ },
];

const PER_FILE_LIMITS = {
  'AGENTS.md': 8192,
  'README.md': 6144,
  'docs/README.md': 4096,
  'docs/context.md': 10240,
  'docs/1-product/product.md': 15360,
  'docs/1-product/glossary.md': 14336,
  // Exception: docs/1-product/roadmap.md has no per-file byte cap (comprehensive master roadmap & Execution DAG).
  'docs/3-architecture/overview.md': 10240,
  'docs/3-architecture/data-and-security.md': 10240,
  'docs/4-engineering/workflow.md': 10240,
  'docs/4-engineering/versioning.md': 8192,
  'docs/4-engineering/coding-rules.md': 10240,
  'docs/4-engineering/testing.md': 8192,
  'docs/4-engineering/docs-rules.md': 8192,
  'docs/4-engineering/prompts.md': 5120,
};

function clampScore(num) {
  return Math.max(0, Math.min(10, Number(num.toFixed(1))));
}

function scanBannedTerms(filesToScan) {
  const hits = [];
  for (const abs of filesToScan) {
    if (/\.(png|ico|jpg|jpeg|svg|woff|woff2|ttf|webp|bundle)$/i.test(abs)) continue;
    const rel = toPosix(path.relative(ROOT, abs));
    let content = fs.readFileSync(abs, 'utf8');
    if (rel === 'docs/1-product/glossary.md') {
      const marker = '### Istilah Lama yang Dipensiunkan';
      const idx = content.indexOf(marker);
      if (idx !== -1) content = content.slice(0, idx);
    }
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const bp of BANNED_PATTERNS) {
        if (bp.re.test(line)) {
          hits.push(`${rel}:${idx + 1} [${bp.name}] -> ${line.trim().slice(0, 90)}`);
          break;
        }
      }
    });
  }
  return hits;
}

function parseRoadmapPhaseRows(roadmapPath) {
  if (!fs.existsSync(roadmapPath)) {
    return {
      rowsByPhase: new Map(),
      errs: ['[Traceability] Missing docs/1-product/roadmap.md'],
    };
  }
  return extractRoadmapSection3Rows(fs.readFileSync(roadmapPath, 'utf8'));
}

function main() {
  const errors = [];
  const pkg = readPackageJson();
  const activeDocs = getActiveDocFiles();
  const specFiles = getSpecFiles();
  const adrFiles = getAdrFiles();
  const archivedFiles = getArchivedV1Files();
  const entries = readChangelogEntries();

  // 1. Completeness
  const mapPath = path.join(ROOT, '_archive', 'MIGRATION-MAP.md');
  const mapRaw = fs.existsSync(mapPath) ? fs.readFileSync(mapPath, 'utf8') : '';
  const archiveReadmePath = path.join(ROOT, '_archive', 'README.md');
  if (!fs.existsSync(archiveReadmePath)) {
    errors.push('[Completeness] Missing central archive guide: _archive/README.md');
  }
  const requiredArchiveEntries = [
    '_archive/src/prototype/',
    '_archive/src/domains/public-reader/',
    '_archive/scripts/wave-migration/',
    '_archive/drizzle/',
  ];
  for (const reqEntry of requiredArchiveEntries) {
    if (!mapRaw.includes(reqEntry)) {
      errors.push(`[Completeness] Central archive entry missing in _archive/MIGRATION-MAP.md: ${reqEntry}`);
    }
  }
  for (const retiredPath of ['docs/_archive', 'src/prototype', 'src/domains/public-reader']) {
    if (fs.existsSync(path.join(ROOT, retiredPath))) {
      errors.push(`[Completeness] Retired path still exists outside _archive/: ${retiredPath}`);
    }
  }
  let mappedCount = 0;
  for (const abs of archivedFiles) {
    const rel = toPosix(path.relative(ROOT, abs));
    if (mapRaw.includes(rel)) mappedCount += 1;
    else errors.push(`[Completeness] Unmapped archived v1 file in MIGRATION-MAP.md: ${rel}`);
  }
  const specIds = new Set(specFiles.map((f) => path.basename(f, '.md')));
  const missingSpecs = EXPECTED_SPECS.filter((id) => !specIds.has(id));
  if (missingSpecs.length) {
    errors.push(`[Completeness] Missing expected specs: ${missingSpecs.join(', ')}`);
  }
  const actualDomains = fs
    .readdirSync(path.join(ROOT, 'src', 'domains'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const agentsRaw = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
  const overviewRaw = fs.readFileSync(path.join(ROOT, 'docs', '3-architecture', 'overview.md'), 'utf8');
  const undocumentedDomains = actualDomains.filter(
    (d) => !agentsRaw.includes(d) || !overviewRaw.includes(d),
  );
  if (undocumentedDomains.length) {
    errors.push(`[Completeness] Undocumented domains: ${undocumentedDomains.join(', ')}`);
  }
  const archiveRatio = archivedFiles.length ? mappedCount / archivedFiles.length : 1;
  const specRatio = (EXPECTED_SPECS.length - missingSpecs.length) / EXPECTED_SPECS.length;
  const domRatio = actualDomains.length
    ? (actualDomains.length - undocumentedDomains.length) / actualDomains.length
    : 1;
  const completenessScore = clampScore(10 * (archiveRatio * 0.4 + specRatio * 0.4 + domRatio * 0.2));

  // 2. Traceability
  const adrPrefixes = new Set(adrFiles.map((f) => path.basename(f).slice(0, 4)));
  let validChangelogEntries = 0;
  for (const [idx, e] of entries.entries()) {
    const ok =
      Boolean(e.id) &&
      typeof e.version === 'string' &&
      /^v\d+\.\d+\.\d+(\.\d+)?(-[a-z0-9.-]+)?$/i.test(e.version) &&
      Boolean(e.date) &&
      Boolean(e.type) &&
      Array.isArray(e.area) &&
      typeof e.summary === 'string' &&
      Array.isArray(e.files) &&
      Array.isArray(e.specs) &&
      Boolean(e.verified);
    if (ok) validChangelogEntries += 1;
    else errors.push(`[Traceability] Invalid changelog.jsonl entry at index ${idx}`);
  }
  const { rowsByPhase: roadmapRowsByPhase, errs: roadmapPhaseErrors } = parseRoadmapPhaseRows(
    path.join(ROOT, 'docs', '1-product', 'roadmap.md'),
  );
  const roadmapPhaseIds = new Set(roadmapRowsByPhase.keys());
  roadmapPhaseErrors.forEach((err) => errors.push(err));

  const shippedPhases = collectShippedPhases(entries);
  const roadmapSyncErrors = [];
  for (const [phaseId, shippedVer] of shippedPhases.entries()) {
    const row = roadmapRowsByPhase.get(phaseId);
    if (!row || !row.isShippedDone) {
      roadmapSyncErrors.push(
        `[Traceability] Phase ${phaseId} (${shippedVer}) is shipped in changelog.jsonl, but docs/1-product/roadmap.md does not mark it **SHIPPED** (done). Run \`npm run docs:build\`.`,
      );
    }
  }

  let traceableSpecs = 0;
  for (const abs of specFiles) {
    const rel = toPosix(path.relative(ROOT, abs));
    const { data } = parseFrontmatter(fs.readFileSync(abs, 'utf8'));
    const statusOk = data && VALID_STATUSES.has(data.status);
    const codeArr = Array.isArray(data?.code) ? data.code : [];
    const decArr = Array.isArray(data?.decisions) ? data.decisions : [];
    const phasesArr = toStringArray(data?.phases);
    const codeReqOk = (data?.status !== 'done' && data?.status !== 'partial') || codeArr.length > 0;
    const decOk =
      decArr.length > 0 &&
      decArr.every((d) => adrPrefixes.has(String(d).replace(/^ADR-/i, '').padStart(4, '0')));
    const phasesOk =
      phasesArr.length > 0 &&
      phasesArr.every((p) => PHASE_ID_RE.test(p) && roadmapPhaseIds.has(p));
    const allPhasesShipped =
      phasesArr.length > 0 &&
      phasesArr.every((p) => roadmapRowsByPhase.get(p)?.isShippedDone === true);
    if (allPhasesShipped && data?.status !== 'done') {
      roadmapSyncErrors.push(
        `[Traceability] Spec ${rel} has all phases shipped (${phasesArr.join(', ')}) but status is "${data?.status}" instead of "done".`,
      );
    }
    if (statusOk && codeReqOk && decOk && phasesOk) traceableSpecs += 1;
    else {
      if (!statusOk || !codeReqOk || !decOk) {
        errors.push(`[Traceability] Spec missing status/code/valid decisions: ${rel}`);
      }
      if (!phasesOk) {
        errors.push(`[Traceability] Spec missing or invalid phases (must match /^\\d+[A-Z]$/ and exist in roadmap.md): ${rel}`);
      }
    }
  }
  roadmapSyncErrors.forEach((err) => errors.push(err));

  const traceChangelogRatio = entries.length ? validChangelogEntries / entries.length : 0;
  const traceSpecRatio = specFiles.length ? traceableSpecs / specFiles.length : 1;
  const roadmapPhasePenalty = roadmapPhaseErrors.length > 0 || roadmapSyncErrors.length > 0 ? 3 : 0;
  const traceabilityScore = clampScore(10 * (traceChangelogRatio * 0.4 + traceSpecRatio * 0.6) - roadmapPhasePenalty);

  // 3. Machine-Readability
  let validFrontmatterCount = 0;
  for (const abs of activeDocs) {
    const rel = toPosix(path.relative(ROOT, abs));
    const { data } = parseFrontmatter(fs.readFileSync(abs, 'utf8'));
    const ok =
      data &&
      typeof data.title === 'string' &&
      data.title.length > 0 &&
      VALID_STATUSES.has(data.status) &&
      typeof data.updated === 'string' &&
      typeof data.summary === 'string' &&
      data.summary.length > 0;
    if (ok) validFrontmatterCount += 1;
    else errors.push(`[Machine-Readability] Invalid frontmatter in ${rel}`);
  }
  const indexJsonPath = path.join(ROOT, 'docs', '_generated', 'index.json');
  const featuresJsonPath = path.join(ROOT, 'docs', '_generated', 'features.json');
  const graphJsonPath = path.join(ROOT, 'docs', '_generated', 'graph.json');
  const changelogMdPath = path.join(ROOT, 'docs', 'changelog', 'CHANGELOG.md');
  const llmsPath = path.join(ROOT, 'llms.txt');
  const versionTsPath = path.join(ROOT, 'src', 'global', 'config', 'version.generated.ts');
  let generatedOk = 0;
  const generatedTargets = [indexJsonPath, featuresJsonPath, graphJsonPath, changelogMdPath, llmsPath, versionTsPath];
  for (const g of generatedTargets) {
    if (!fs.existsSync(g)) {
      errors.push(`[Machine-Readability] Missing generated file: ${toPosix(path.relative(ROOT, g))}`);
    }
  }
  try {
    const idxData = JSON.parse(fs.readFileSync(indexJsonPath, 'utf8'));
    const featData = JSON.parse(fs.readFileSync(featuresJsonPath, 'utf8'));
    const graphData = JSON.parse(fs.readFileSync(graphJsonPath, 'utf8'));
    if (idxData.version === pkg.version && idxData.count === activeDocs.length) generatedOk += 1;
    else errors.push('[Machine-Readability] docs/_generated/index.json is stale.');
    if (featData.version === pkg.version && featData.count === specFiles.length) generatedOk += 1;
    else errors.push('[Machine-Readability] docs/_generated/features.json is stale.');
    if (
      graphData.version === pkg.version &&
      graphData.nodeCount === activeDocs.length &&
      graphData.nodes &&
      typeof graphData.nodes === 'object'
    ) {
      generatedOk += 1;
    } else {
      errors.push('[Machine-Readability] docs/_generated/graph.json is stale or invalid.');
    }
  } catch (err) {
    errors.push(`[Machine-Readability] Failed parsing generated JSON: ${err.message}`);
  }
  const fmRatio = activeDocs.length ? validFrontmatterCount / activeDocs.length : 1;
  const genRatio = generatedTargets.every((g) => fs.existsSync(g)) && generatedOk === 3 ? 1 : 0;
  const machineReadabilityScore = clampScore(10 * (fmRatio * 0.6 + genRatio * 0.4));

  // 4. Decision Governance
  let validAdrs = 0;
  for (const abs of adrFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = toPosix(path.relative(ROOT, abs));
    const bytes = Buffer.byteLength(raw, 'utf8');
    const { data } = parseFrontmatter(raw);
    const banned = scanBannedTerms([abs]);
    const ok = data && VALID_STATUSES.has(data.status) && bytes <= 4096 && banned.length === 0;
    if (ok) validAdrs += 1;
    else errors.push(`[Decision Governance] ADR issue in ${rel} (${bytes}B, banned=${banned.length})`);
  }
  if (adrFiles.length < 34) {
    errors.push(`[Decision Governance] Expected >= 34 ADRs, found ${adrFiles.length}`);
  }
  const govCountRatio = Math.min(1, adrFiles.length / 34);
  const govValidRatio = adrFiles.length ? validAdrs / adrFiles.length : 0;
  const governanceScore = clampScore(10 * (govCountRatio * 0.4 + govValidRatio * 0.6));

  // 5. Actionability
  let actionableSpecs = 0;
  for (const abs of specFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = toPosix(path.relative(ROOT, abs));
    const hasAc = /`AC-1`/.test(raw) && /###?\s+Acceptance Criteria/i.test(raw);
    const hasAnchors = /###?\s+Code Anchors/i.test(raw);
    if (hasAc && hasAnchors) actionableSpecs += 1;
    else errors.push(`[Actionability] Spec missing AC-1 or Code Anchors section: ${rel}`);
  }
  const actionabilityScore = clampScore(10 * (specFiles.length ? actionableSpecs / specFiles.length : 0));

  // 6. Accuracy & Identity Purity
  const brokenLinks = [];
  const adrMap = buildAdrPrefixMap(adrFiles);
  const activeSet = new Set(activeDocs.map((f) => toPosix(path.relative(ROOT, f))));
  for (const abs of [...activeDocs, path.join(ROOT, 'AGENTS.md'), path.join(ROOT, 'README.md')]) {
    const raw = fs.readFileSync(abs, 'utf8');
    const dir = path.dirname(abs);
    const rel = toPosix(path.relative(ROOT, abs));
    const { data, body } = parseFrontmatter(raw);
    for (const relLink of extractRelativeLinks(body)) {
      const target = path.resolve(dir, relLink);
      if (!fs.existsSync(target)) {
        brokenLinks.push(`${rel} -> ${relLink}`);
      }
    }
    if (activeSet.has(rel)) {
      for (const ref of [...toStringArray(data?.depends_on), ...toStringArray(data?.superseded_by)]) {
        if (!resolveDocRef(ref, adrMap, activeSet)) {
          brokenLinks.push(`${rel} -> frontmatter:${ref}`);
        }
      }
    }
  }
  const brokenCodePaths = [];
  for (const abs of specFiles) {
    const { data } = parseFrontmatter(fs.readFileSync(abs, 'utf8'));
    const codeArr = Array.isArray(data?.code) ? data.code : [];
    for (const c of codeArr) {
      if (!fs.existsSync(path.join(ROOT, c))) {
        brokenCodePaths.push(`${toPosix(path.relative(ROOT, abs))} -> ${c}`);
      }
    }
  }
  if (fs.existsSync(llmsPath)) {
    for (const rawLine of fs.readFileSync(llmsPath, 'utf8').split(/\r?\n/)) {
      const m = rawLine.match(/^-\s+((?:docs\/[^\s]+)|AGENTS\.md|README\.md)/);
      if (m && !fs.existsSync(path.join(ROOT, m[1]))) {
        brokenLinks.push(`llms.txt -> ${m[1]}`);
      }
    }
  }
  const srcFiles = walkFiles(path.join(ROOT, 'src'));
  const bannedScanTargets = [
    ...srcFiles,
    ...activeDocs,
    path.join(ROOT, 'AGENTS.md'),
    path.join(ROOT, 'README.md'),
    llmsPath,
  ].filter((f) => fs.existsSync(f));
  const bannedHits = scanBannedTerms(bannedScanTargets);

  const migrationFiles = fs
    .readdirSync(path.join(ROOT, 'supabase', 'migrations'))
    .filter((f) => f.endsWith('.sql'));
  const sqlPure =
    migrationFiles.includes('00000000000000_sidra_v0_baseline.sql') &&
    migrationFiles.every((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f));

  brokenLinks.forEach((b) => errors.push(`[Accuracy] Broken link: ${b}`));
  brokenCodePaths.forEach((b) => errors.push(`[Accuracy] Broken code path: ${b}`));
  bannedHits.forEach((b) => errors.push(`[Identity Purity] Banned term: ${b}`));
  if (!sqlPure) {
    errors.push(`[Accuracy] Migrations must include 00000000000000_sidra_v0_baseline.sql and chronological YYYYMMDDHHMMSS_<name>.sql files only, found: ${migrationFiles.join(', ')}`);
  }
  const accuracyPenalty =
    (brokenLinks.length > 0 ? 3 : 0) +
    (brokenCodePaths.length > 0 ? 3 : 0) +
    (bannedHits.length > 0 ? 5 : 0) +
    (!sqlPure ? 3 : 0) +
    (undocumentedDomains.length > 0 ? 2 : 0);
  const accuracyScore = clampScore(10 - accuracyPenalty);

  // 7. DRY / Single Source of Truth
  const markerFiles = [
    { path: 'docs/changelog/CHANGELOG.md', marker: 'CHANGELOG' },
    { path: 'docs/1-product/roadmap.md', marker: 'FEATURE_STATUS_TABLE' },
    { path: 'docs/context.md', marker: 'ACTIVE_METRICS' },
  ];
  let markersValid = 0;
  for (const m of markerFiles) {
    const raw = fs.existsSync(path.join(ROOT, m.path))
      ? fs.readFileSync(path.join(ROOT, m.path), 'utf8')
      : '';
    if (
      raw.includes(`<!-- GENERATED:START:${m.marker} -->`) &&
      raw.includes(`<!-- GENERATED:END:${m.marker} -->`)
    ) {
      markersValid += 1;
    } else {
      errors.push(`[DRY] Missing generated marker ${m.marker} in ${m.path}`);
    }
  }
  const specTitles = new Set();
  let dupTitles = 0;
  for (const abs of specFiles) {
    const { data } = parseFrontmatter(fs.readFileSync(abs, 'utf8'));
    if (data?.title) {
      if (specTitles.has(data.title)) dupTitles += 1;
      specTitles.add(data.title);
    }
  }
  const forbiddenConfigFiles = ['preset.json', 'lms-policy.json', 'setting.json'].filter((f) =>
    fs.existsSync(path.join(ROOT, f)),
  );
  if (forbiddenConfigFiles.length) {
    errors.push(`[DRY] Fragmented config files found at root: ${forbiddenConfigFiles.join(', ')}`);
  }
  const dryScore = clampScore(
    10 * (markersValid / markerFiles.length) - (dupTitles > 0 ? 2 : 0) - (forbiddenConfigFiles.length ? 3 : 0),
  );

  // 8. Test Alignment (Anti-Watermelon Guard: `done` requires real existing tests, never `none:`)
  let testedSpecs = 0;
  let checkedTestSpecs = 0;
  for (const abs of specFiles) {
    const rel = toPosix(path.relative(ROOT, abs));
    const { data } = parseFrontmatter(fs.readFileSync(abs, 'utf8'));
    if (data?.status === 'done' || data?.status === 'partial') {
      checkedTestSpecs += 1;
      const testsArr = Array.isArray(data?.tests) ? data.tests : [];
      const allValid =
        testsArr.length > 0 &&
        testsArr.every((t) => {
          const val = String(t);
          if (val.startsWith('none: ')) {
            return data.status !== 'done';
          }
          return fs.existsSync(path.join(ROOT, val));
        });
      if (allValid) testedSpecs += 1;
      else errors.push(`[Test Alignment] Invalid, missing, or 'none:' tests for status=${data.status} in ${rel}`);
    }
  }
  const domainTestFiles = walkFiles(
    path.join(ROOT, 'src', 'domains'),
    (f) => /\.(test|spec)\.(ts|tsx)$/.test(f),
  );
  const invalidDomainTests = [];
  for (const abs of domainTestFiles) {
    const rel = toPosix(path.relative(ROOT, abs));
    if (!/^src\/domains\/[^/]+\/__tests__\/[^/]+\.(test|spec)\.(ts|tsx)$/.test(rel)) {
      invalidDomainTests.push(rel);
      errors.push(`[Test Alignment] Domain test must reside in src/domains/<domain>/__tests__/: ${rel}`);
    }
  }
  const specAlignRatio = checkedTestSpecs ? testedSpecs / checkedTestSpecs : 1;
  const domainLayoutRatio = domainTestFiles.length
    ? (domainTestFiles.length - invalidDomainTests.length) / domainTestFiles.length
    : 1;
  const testAlignmentScore = clampScore(10 * (specAlignRatio * 0.7 + domainLayoutRatio * 0.3));

  // 9. Token Efficiency
  const l0Files = ['AGENTS.md', 'docs/README.md', 'docs/context.md'];
  const l0Bytes = l0Files.reduce((sum, f) => sum + Buffer.byteLength(fs.readFileSync(path.join(ROOT, f), 'utf8'), 'utf8'), 0);
  const activeBytes = activeDocs.reduce((sum, abs) => sum + Buffer.byteLength(fs.readFileSync(abs, 'utf8'), 'utf8'), 0);
  let sizeViolations = 0;
  if (l0Bytes > 22528) {
    errors.push(`[Token Efficiency] L0 total exceeds 22 KB: ${l0Bytes} bytes`);
    sizeViolations += 1;
  }
  if (activeBytes > 256000) {
    errors.push(`[Token Efficiency] Total active docs exceeds 250 KB: ${activeBytes} bytes`);
    sizeViolations += 1;
  }
  for (const [rel, limit] of Object.entries(PER_FILE_LIMITS)) {
    const b = Buffer.byteLength(fs.readFileSync(path.join(ROOT, rel), 'utf8'), 'utf8');
    if (b > limit) {
      errors.push(`[Token Efficiency] ${rel} exceeds ${limit} bytes (${b} bytes)`);
      sizeViolations += 1;
    }
  }
  for (const abs of specFiles) {
    const rel = toPosix(path.relative(ROOT, abs));
    const b = Buffer.byteLength(fs.readFileSync(abs, 'utf8'), 'utf8');
    if (b > 12288) {
      errors.push(`[Token Efficiency] ${rel} exceeds 12 KB (${b} bytes)`);
      sizeViolations += 1;
    }
  }
  for (const e of entries) {
    if ((e.summary || '').length > 280) {
      errors.push(`[Token Efficiency] Changelog summary > 280 chars for ${e.id}`);
      sizeViolations += 1;
    }
  }
  const tokenEfficiencyScore = clampScore(10 - sizeViolations * 1.5);

  // 10. Automation & Local Git Versioning
  const reqScripts = [
    'docs:build',
    'docs:check',
    'git:setup',
    'git:backup',
    'release',
    'work:start',
    'work:ship',
    'exp:abort',
    'release:rollback',
    'release:squash',
    'verify',
  ];
  const missingPkgScripts = reqScripts.filter((s) => !pkg.scripts?.[s]);
  const reqScriptFiles = [
    '.githooks/commit-msg',
    'scripts/docs/lib.mjs',
    'scripts/docs/build.mjs',
    'scripts/docs/check.mjs',
    'scripts/version/lib.mjs',
    'scripts/version/git-setup.mjs',
    'scripts/version/release.mjs',
    'scripts/version/backup-bundle.mjs',
    'scripts/version/work-start.mjs',
    'scripts/version/work-ship.mjs',
    'scripts/version/exp-abort.mjs',
    'scripts/version/release-rollback.mjs',
    'scripts/version/release-squash.mjs',
  ];
  const missingScriptFiles = reqScriptFiles.filter((f) => !fs.existsSync(path.join(ROOT, f)));

  let gitAuthorOk = false;
  let gitEmailOk = false;
  let gitHooksOk = false;
  try {
    gitAuthorOk = runGit('git config --local user.name') === 'sidra-dev';
    gitEmailOk = runGit('git config --local user.email') === 'dev@sidra.local';
    gitHooksOk = runGit('git config --local core.hooksPath') === '.githooks';
  } catch {
    // checked below
  }
  const ctxFm = parseFrontmatter(fs.readFileSync(path.join(ROOT, 'docs', 'context.md'), 'utf8')).data;
  const verTs = fs.existsSync(versionTsPath) ? fs.readFileSync(versionTsPath, 'utf8') : '';
  const versionParityOk =
    ctxFm?.version === pkg.version && verTs.includes(`APP_VERSION = '${pkg.version}'`);

  if (missingPkgScripts.length) errors.push(`[Automation] Missing package.json scripts: ${missingPkgScripts.join(', ')}`);
  if (missingScriptFiles.length) errors.push(`[Automation] Missing script files: ${missingScriptFiles.join(', ')}`);
  if (!gitAuthorOk || !gitEmailOk || !gitHooksOk) {
    errors.push('[Automation] Local git config mismatch (run `npm run git:setup`).');
  }
  if (!versionParityOk) errors.push('[Automation] Version mismatch across package.json, docs/context.md, and version.generated.ts.');

  const autoChecks = [
    missingPkgScripts.length === 0,
    missingScriptFiles.length === 0,
    gitAuthorOk && gitEmailOk && gitHooksOk,
    versionParityOk,
  ];
  const automationScore = clampScore(10 * (autoChecks.filter(Boolean).length / autoChecks.length));

  const dimensions = [
    { id: 1, name: 'Completeness', score: completenessScore, detail: `${mappedCount}/${archivedFiles.length} v1 files mapped · ${specFiles.length}/${EXPECTED_SPECS.length} specs · ${actualDomains.length} domains` },
    { id: 2, name: 'Traceability', score: traceabilityScore, detail: `${validChangelogEntries}/${entries.length} JSONL entries · ${traceableSpecs}/${specFiles.length} specs linked` },
    { id: 3, name: 'Machine-Readability', score: machineReadabilityScore, detail: `${validFrontmatterCount}/${activeDocs.length} valid frontmatter · JSON/TS synced` },
    { id: 4, name: 'Decision Governance', score: governanceScore, detail: `${validAdrs}/${adrFiles.length} ADRs valid & <= 4 KB` },
    { id: 5, name: 'Actionability', score: actionabilityScore, detail: `${actionableSpecs}/${specFiles.length} specs with AC-* & Code Anchors` },
    { id: 6, name: 'Accuracy & Identity Purity', score: accuracyScore, detail: `${brokenLinks.length} broken links · ${brokenCodePaths.length} broken code paths · ${bannedHits.length} banned hits · SQL pure=${sqlPure}` },
    { id: 7, name: 'DRY / Single Source of Truth', score: dryScore, detail: `${markersValid}/3 generated markers · ${dupTitles} dup titles` },
    { id: 8, name: 'Test Alignment', score: testAlignmentScore, detail: `${testedSpecs}/${checkedTestSpecs} done/partial specs aligned with tests` },
    { id: 9, name: 'Token Efficiency', score: tokenEfficiencyScore, detail: `L0=${(l0Bytes / 1024).toFixed(1)} KB (<=22 KB) · Active=${(activeBytes / 1024).toFixed(1)} KB (<=250 KB)` },
    { id: 10, name: 'Automation & Local Git Versioning', score: automationScore, detail: `v${pkg.version} parity=${versionParityOk} · sidra-dev=${gitAuthorOk}` },
  ];

  const avgScore = (dimensions.reduce((s, d) => s + d.score, 0) / dimensions.length).toFixed(2);
  const scorecardLines = [
    '# Sidra Documentation & Identity Scorecard',
    '',
    `> GENERATED FILE — Run \`npm run docs:check\`. Version: \`v${pkg.version}\` · Average: **${avgScore}/10.0**`,
    '',
    '| # | Dimensi Metrik | Skor | Target | Status | Detail Pengukuran |',
    '| :-: | :--- | :---: | :---: | :---: | :--- |',
    ...dimensions.map((d) => {
      const ok = d.score >= 9.0;
      return `| ${d.id} | **${d.name}** | **${d.score.toFixed(1)}** | >= 9.0 | ${ok ? 'PASS' : 'FAIL'} | ${d.detail} |`;
    }),
    '',
  ];
  fs.writeFileSync(path.join(ROOT, 'docs', '_generated', 'scorecard.md'), scorecardLines.join('\n'), 'utf8');

  const belowTarget = dimensions.filter((d) => d.score < 9.0);
  if (errors.length > 0 || belowTarget.length > 0) {
    console.error(`[docs:check] FAILED (${errors.length} error(s), ${belowTarget.length} metric(s) < 9.0):`);
    for (const err of errors) console.error('  -', err);
    for (const b of belowTarget) console.error(`  - Metric < 9.0: ${b.name} = ${b.score}`);
    process.exit(1);
  }

  console.log(`[docs:check] PASSED — All 10 Scorecard metrics >= 9.0 (avg ${avgScore}/10), 0 banned terms.`);
}

main();
