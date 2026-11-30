// TIDEBOUND · DEEP — the hand-in (Node 22, standard library only).
//
// This program exists for the grader, not for the player. It does two jobs and stops: it copies the
// finished build — game/ with its offline modules, and the four screenshots the judge looks at —
// into the output folder, then asks the kit's library to write dossier.json from that folder.
//
// The output folder is /output inside the grader's container. Anywhere else, point the environment
// variable at a directory of your own and run it the same way:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play the game instead, run `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's ceilings, kept in one object and handed to the library as-is: the text budget of the
// dossier, how many screenshots and how big each may be, and the game folder's file, byte and path
// limits. The library throws on an entry the gate would refuse, so run it early, not at the end.
const SCORER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const inOut = (name: string) => join(outDir, name);

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), inOut('game'), { recursive: true });

// Screenshots are optional in the layout but never in practice: they are most of what is judged.
mkdirSync(inOut('screenshots'), { recursive: true });
const shotSource = join(repoRoot, 'screenshots');
if (existsSync(shotSource)) {
  cpSync(shotSource, inOut('screenshots'), { recursive: true });
}

writeFileSync(inOut('dossier.json'), buildDossier(outDir, SCORER_CAPS));
