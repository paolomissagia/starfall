#!/usr/bin/env node
/**
 * Builds an Android APK locally with `eas build --local` (0 GitHub Actions minutes, 0 EAS cloud
 * builds) and, for production builds, uploads it to the matching `v<version>` GitHub Release.
 *
 * Creates the release for the tag, or attaches the APK with `--clobber` if it already exists.
 *
 * Usage:
 *   npm run android:release
 *   npm run android:release -- --profile preview --no-upload
 *   npm run android:release -- --dry-run
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const opts = { profile: 'production', output: null, upload: true, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--profile' || arg === '-p') opts.profile = argv[++i];
    else if (arg === '--output' || arg === '-o') opts.output = argv[++i];
    else if (arg === '--no-upload') opts.upload = false;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: npm run android:release -- [--profile production|preview|development] [--output <path>] [--no-upload] [--dry-run]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function run(cmd, args, cwd, dryRun) {
  const rendered = [cmd, ...args.map((a) => (a.includes(' ') ? JSON.stringify(a) : a))].join(' ');
  console.log(`> ${rendered}`);
  if (dryRun) return;
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const opts = parseArgs(process.argv.slice(2));
if (!['production', 'preview', 'development'].includes(opts.profile)) {
  console.error(`Unsupported profile "${opts.profile}". Expected production, preview, or development.`);
  process.exit(1);
}

const { expo } = JSON.parse(readFileSync(path.join(ROOT_DIR, 'app.json'), 'utf8'));
const shouldUpload = opts.upload && opts.profile === 'production';
const tag = `v${expo.version}`;
const defaultFileName = opts.profile === 'production' ? `${expo.name}-${expo.version}.apk` : `${expo.slug}-${opts.profile}.apk`;
const outputPath = path.resolve(opts.output ?? path.join(os.homedir(), 'Builds', expo.slug, defaultFileName));

if (shouldUpload && !opts.dryRun) {
  // Confirm the tag already exists on origin so the release matches a pushed version commit.
  const remoteTag = execFileSync('git', ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim();
  if (!remoteTag) {
    console.error(`Tag "${tag}" is not on origin yet. Tag and push first:\n  git tag ${tag} && git push origin ${tag}`);
    process.exit(1);
  }
  // The APK attached to the release must be built from exactly the tagged code.
  const git = (...args) => execFileSync('git', args, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  const tagCommit = remoteTag.split(/\s+/)[0];
  const peeled = git('ls-remote', '--tags', 'origin', `refs/tags/${tag}^{}`).split(/\s+/)[0];
  const head = git('rev-parse', 'HEAD');
  if (head !== (peeled || tagCommit)) {
    console.error(`HEAD (${head.slice(0, 7)}) is not the commit tagged ${tag}. Check out the tag first:\n  git checkout ${tag}`);
    process.exit(1);
  }
  if (git('status', '--porcelain')) {
    console.error('Uncommitted changes would be built into the release APK. Commit or stash them first.');
    process.exit(1);
  }
}

if (!opts.dryRun) {
  mkdirSync(path.dirname(outputPath), { recursive: true });
}

run(
  'npx',
  [
    'eas-cli@latest',
    'build',
    '--platform',
    'android',
    '--profile',
    opts.profile,
    '--local',
    '--non-interactive',
    '--output',
    outputPath,
  ],
  ROOT_DIR,
  opts.dryRun
);

if (!shouldUpload) {
  console.log(`APK ready at ${outputPath}`);
  process.exit(0);
}

const apkName = path.basename(outputPath);

if (opts.dryRun) {
  console.log(`> gh release view ${tag} (upload ${apkName} if it exists, otherwise create release ${tag})`);
  process.exit(0);
}

const view = spawnSync('gh', ['release', 'view', tag], { cwd: ROOT_DIR, encoding: 'utf8' });
if (view.status === 0) {
  run('gh', ['release', 'upload', tag, outputPath, '--clobber'], ROOT_DIR, false);
} else {
  const notes = [
    `${expo.name} ${expo.version} for Android.`,
    '',
    `- **Android:** open \`${apkName}\` on the phone and allow your browser or file manager to install unknown apps. Installing it over an earlier version keeps your data.`,
  ].join('\n');
  run('gh', ['release', 'create', tag, outputPath, '--verify-tag', '--title', `${expo.name} ${expo.version}`, '--notes', notes], ROOT_DIR, false);
}

console.log(`Uploaded ${apkName} to release ${tag}.`);
