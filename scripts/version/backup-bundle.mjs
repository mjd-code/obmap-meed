import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version || '0.0.0';
const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const backupsDir = path.join(root, 'backups');
fs.mkdirSync(backupsDir, { recursive: true });

const bundleName = `sidra-v${version}-${today}.bundle`;
const bundleRel = path.join('backups', bundleName).replace(/\\/g, '/');

execSync(`git bundle create "${bundleRel}" --all`, { stdio: 'inherit' });
execSync(`git bundle verify "${bundleRel}"`, { stdio: 'inherit' });

const stat = fs.statSync(path.join(root, bundleRel));
console.log(`[git:backup] Created verified bundle: ${bundleRel} (${stat.size} bytes)`);
