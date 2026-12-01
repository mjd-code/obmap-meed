import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function run(cmd) {
  return execSync(cmd, { encoding: 'utf8' }).trim();
}

const root = process.cwd();
const hookPath = path.join(root, '.githooks', 'commit-msg');
if (!fs.existsSync(hookPath)) {
  throw new Error('Missing .githooks/commit-msg hook file.');
}

try {
  fs.chmodSync(hookPath, 0o755);
} catch {
  // Windows ignores POSIX mode bits cleanly
}

run('git config --local user.name "sidra-dev"');
run('git config --local user.email "dev@sidra.local"');
run('git config --local core.hooksPath .githooks');

const userName = run('git config --local user.name');
const userEmail = run('git config --local user.email');
const hooksPath = run('git config --local core.hooksPath');

console.log('[git:setup] Configured local git identity & hooks:');
console.log(`  user.name=${userName}`);
console.log(`  user.email=${userEmail}`);
console.log(`  core.hooksPath=${hooksPath}`);
