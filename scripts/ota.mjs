#!/usr/bin/env node
/**
 * Publishes an Android-only EAS Update.
 *
 * Always passes `--platform android` so we never publish orphan iOS bundles (there are no iOS builds).
 *
 * Usage:
 *   npm run ota
 *   npm run ota -- --channel preview --message "Try new scoring"
 *   npm run ota -- --dry-run
 */
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function defaultMessage() {
  try {
    const subject = execFileSync('git', ['log', '-1', '--format=%s'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
    return `${subject} (${sha})`;
  } catch {
    return 'Android OTA update';
  }
}

function parseArgs(argv) {
  const opts = { channel: 'production', message: null, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--channel' || arg === '-c') opts.channel = argv[++i];
    else if (arg === '--message' || arg === '-m') opts.message = argv[++i];
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: npm run ota -- [--channel production|preview] [--message "..."] [--dry-run]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (!['production', 'preview'].includes(opts.channel)) {
  console.error(`Unsupported channel "${opts.channel}". Expected production or preview.`);
  process.exit(1);
}

const args = [
  'eas-cli@latest',
  'update',
  '--platform',
  'android',
  '--channel',
  opts.channel,
  '--environment',
  opts.channel,
  '--message',
  opts.message ?? defaultMessage(),
  '--non-interactive',
];

console.log(`> npx ${args.map((a) => (a.includes(' ') ? JSON.stringify(a) : a)).join(' ')}`);
if (opts.dryRun) process.exit(0);

const res = spawnSync('npx', args, { cwd: ROOT_DIR, stdio: 'inherit' });
process.exit(res.status ?? 1);
