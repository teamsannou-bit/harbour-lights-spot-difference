// Harbour Lights: the hand-in program (Node 22, standard library only).
// It gathers the playable game and its screenshots into the output
// directory and writes the dossier the judge reads, using the kit's
// vendored library. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with /output as the destination instead.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const dest = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the bounty gives buildDossier: the text cap shapes the dossier,
// the rest refuse an entry the scorer would refuse outright.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(dest, { recursive: true });
  cpSync(join(root, 'game'), join(dest, 'game'), { recursive: true });
  mkdirSync(join(dest, 'screenshots'), { recursive: true });
  if (existsSync(join(root, 'screenshots'))) {
    cpSync(join(root, 'screenshots'), join(dest, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(dest, 'dossier.json'), buildDossier(dest, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error(listProblems(dest));
    process.exitCode = 1;
  }
}

handIn();

// ---- why a dossier was refused, in plain words -------------------------
// buildDossier stops at the first problem it meets; this walks the same
// two folders and names every problem at once, so one local run shows
// them all instead of one at a time.

import { lstatSync, readdirSync } from 'node:fs';
import { GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';

function listProblems(dir: string): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const walk = (rel: string): void => {
    let entries;
    try {
      entries = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel} cannot be read`);
      return;
    }
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
        found.push(`dossier cap: game/${path} is over ${caps.game_path_max_bytes} bytes long`);
      }
      if (e.isDirectory()) walk(path);
      else if (!e.isFile()) found.push(`dossier: game/${path} is not a plain file`);
    }
  };
  try {
    if (!lstatSync(gameDir).isDirectory()) found.push('dossier: game/ is missing');
    else walk('');
  } catch {
    found.push('dossier: game/ is missing');
  }
  const index = join(gameDir, 'index.html');
  try {
    if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
    }
  } catch {
    found.push('dossier: game/index.html is missing');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  } catch {
    found.push('dossier: screenshots/ is missing');
  }
  void GAME_PATH_MAX_BYTES;
  return found.length === 0
    ? '(no further problems found by this listing)'
    : found.map((line) => `  ${line}`).join('\n');
}
