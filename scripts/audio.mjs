#!/usr/bin/env node
/**
 * Records the words of the decks with an Azure voice, for the languages in decks/voices.json.
 * The app plays these files; other languages use the voice of the device.
 *
 * Usage:
 *   node scripts/audio.mjs           # needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION, from .env.local or the shell
 *   node scripts/audio.mjs --check   # change nothing; fail if a recording is missing (npm test runs this)
 *
 * Only what's missing is recorded, so it can be stopped and run again. A file is named after the
 * voice and the text, so changing either records it again, and files no card uses are deleted.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { speakable } from '../src/core/speech.ts';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO_DIR = path.join(ROOT_DIR, 'assets/audio');
const OUTPUT = path.join(ROOT_DIR, 'src/audio/recordings.ts');
const FORMAT = 'audio-24khz-96kbitrate-mono-mp3';
/** Azure's free tier allows 20 requests a minute. */
const REQUEST_INTERVAL_MS = 3200;
/** More than this in one run is a mistake. The free tier has 500,000 a month. */
const MAX_CHARACTERS = 50000;

const levels = JSON.parse(readFileSync(path.join(ROOT_DIR, 'src/core/library/decks.json'), 'utf8'));
const voices = JSON.parse(readFileSync(path.join(ROOT_DIR, 'decks/voices.json'), 'utf8'));

const escapeXml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The request for a word. Multilingual voices guess the language, so it's always stated. */
function ssml({ locale, voice, fixes }, text) {
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${locale}">` +
    `<voice name="${voice}"><mstts:silence type="Leading-exact" value="20ms"/><mstts:silence type="Tailing-exact" value="100ms"/>` +
    `<lang xml:lang="${locale}">${fixes[text] ?? escapeXml(text)}</lang></voice></speak>`
  );
}

/** Every recording the decks need, by language: text -> { body, file }. */
const recordings = Object.entries(voices).map(([code, voice]) => {
  const words = new Map();
  for (const level of levels.filter((l) => l.code === code)) {
    for (const [, front, back] of level.decks.flatMap((deck) => deck.cards)) {
      const text = speakable(level.learning === 'front' ? front : back);
      if (!text) continue;
      const body = ssml(voice, text);
      const name = createHash('sha256').update(FORMAT).update(body).digest('hex').slice(0, 16);
      words.set(text, { body, file: `${code}/${name}.mp3` });
    }
  }
  const unused = Object.keys(voice.fixes).filter((text) => !words.has(text));
  if (unused.length > 0) console.warn(`decks/voices.json: no card says ${unused.join(', ')}`);
  return { code, words };
});

const all = recordings.flatMap(({ words }) => [...words.values()]);
const missing = all.filter(({ file }) => !existsSync(path.join(AUDIO_DIR, file)));
const needed = new Set(all.map(({ file }) => file));
const extra = (existsSync(AUDIO_DIR) ? readdirSync(AUDIO_DIR, { recursive: true }) : []).filter(
  (file) => /\.(mp3|part)$/.test(file) && !needed.has(file.split(path.sep).join('/')),
);
const quote = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const source = `// Built by scripts/audio.mjs. Don't edit.

/** The recording of each word, by language code. */
export const RECORDINGS: Record<string, Record<string, number>> = {
${recordings
  .map(
    ({ code, words }) =>
      `  ${code}: {\n${[...words].map(([text, { file }]) => `    ${quote(text)}: require('../../assets/audio/${file}'),\n`).join('')}  },\n`,
  )
  .join('')}};
`;

if (process.argv.includes('--check')) {
  const built = existsSync(OUTPUT) && readFileSync(OUTPUT, 'utf8') === source;
  if (missing.length > 0 || extra.length > 0 || !built) {
    console.error(`The recordings don't match the decks (${missing.length} missing, ${extra.length} unused). Run: node scripts/audio.mjs`);
    process.exit(1);
  }
  console.log(`${needed.size} recordings, up to date.`);
  process.exit(0);
}

if (missing.length > 0) {
  const envFile = path.join(ROOT_DIR, '.env.local');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region } = process.env;
  if (!key || !region) {
    console.error(`${missing.length} words need recording. Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in .env.local.`);
    process.exit(1);
  }
  // Azure may count the markup too, so this counts all of it.
  const characters = missing.reduce((n, { body }) => n + body.length, 0);
  const words = missing.reduce((n, { body }) => n + body.replace(/<[^>]*>/g, '').length, 0);
  if (words > MAX_CHARACTERS) {
    console.error(`${words} characters is more than the limit of ${MAX_CHARACTERS} a run.`);
    process.exit(1);
  }
  console.log(`Recording ${missing.length} words: ${words} characters, ${characters} with markup.`);
  for (const [i, { body, file }] of missing.entries()) {
    const target = path.join(AUDIO_DIR, file);
    mkdirSync(path.dirname(target), { recursive: true });
    // Renamed once complete, so stopping halfway never leaves a broken recording.
    writeFileSync(`${target}.part`, await record(key, region, body));
    renameSync(`${target}.part`, target);
    if ((i + 1) % 50 === 0) console.log(`${i + 1} of ${missing.length}`);
    await sleep(REQUEST_INTERVAL_MS);
  }
}
for (const file of extra) rmSync(path.join(AUDIO_DIR, file), { force: true });
writeFileSync(OUTPUT, source);
console.log(`${needed.size} recordings: ${missing.length} new, ${extra.length} deleted.`);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function record(key, region, body) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': FORMAT,
        'User-Agent': 'tts-script',
      },
      body,
    });
    if (res.ok) {
      const audio = Buffer.from(await res.arrayBuffer());
      if (audio.length < 1000) throw new Error(`Azure sent no audio for ${body}`);
      return audio;
    }
    if (res.status !== 429 || attempt === 5) throw new Error(`Azure: HTTP ${res.status} ${await res.text()}`);
    await sleep(20000);
  }
}
