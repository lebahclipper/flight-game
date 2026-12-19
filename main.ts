// ARCHIPELAGO POST — Island Hopper: entry program for the make.fun flight
// game bounty (best-flight-game-20261219-1200).
//
// The game itself is the static site under game/ — plain files a desktop
// browser plays offline. This program hands it in: it copies game/ and
// screenshots/ beside this file into the output directory and writes
// dossier.json there with buildDossier from the vendored make.fun library,
// under the same caps the scorer enforces.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: the dossier text budget plus the limits that would
// refuse the entry outright (more than 4 screenshots or one over 256 KiB,
// more than 993 entries or 48 MiB under game/, a game path over 1000 bytes).
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  if (!existsSync(join(here, 'game', 'index.html'))) {
    throw new Error('game/index.html is missing — nothing to hand in');
  }
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): number {
  const dossier = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  return Buffer.byteLength(dossier);
}

try {
  copyEntry();
  const bytes = writeDossier();
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
  console.log(
    `archipelago-post: game/ + ${shots.length} screenshots + dossier.json (${bytes} bytes) -> ${out}`,
  );
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`archipelago-post: dossier refused: ${error.message}`);
  } else {
    console.error(`archipelago-post: ${(error as Error).message}`);
  }
  process.exit(1);
}
