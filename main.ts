// main.ts — WORDLINK's hand-in program.
//
// What it does, in order:
//   1. finds this repository's root from this file's own location;
//   2. copies game/ and screenshots/ into the output directory
//      (/output in the grader, or $MAKEFUN_OUTPUT_DIR anywhere else);
//   3. writes /output/dossier.json with buildDossier from
//      vendor/makefun-game.ts, over exactly the files it just copied,
//      so the dossier always matches the hand-in byte for byte.
//
// It runs on Node 22+ with the standard library only, makes no network
// request, and finishes in well under the grader's 10-second limit.
// Run it locally with, for example:
//   MAKEFUN_OUTPUT_DIR=/tmp/wordlink-out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The caps this bounty holds the hand-in to (competition.yaml):
// the dossier text at most 160 KiB, at most 4 screenshots of at most
// 256 KiB each, game/ at most 993 entries and 48 MiB in all, every
// game/ path at most 1,000 UTF-8 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
} as const;

// The dossier itself may not pass 1.5 MiB (competition.yaml).
const DOSSIER_FILE_MAX_BYTES = 1536 * 1024;

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

// The grader hands the program a writable /output; everywhere else the
// caller points at a scratch directory with MAKEFUN_OUTPUT_DIR.
function outputDir(): string {
  const fromEnv = (process.env.MAKEFUN_OUTPUT_DIR ?? "").trim();
  return fromEnv === "" ? "/output" : resolve(fromEnv);
}

function mustBeDirectory(path: string, what: string): void {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    throw new Error(`main.ts: ${what} is missing: ${path}`);
  }
  if (!stat.isDirectory()) throw new Error(`main.ts: ${what} is not a directory: ${path}`);
}

// clearOwned removes only the three entries this program owns inside the
// output directory, so a second run over the same directory cannot leave
// a stale game/, screenshots/ or dossier.json behind.
function clearOwned(dir: string): void {
  for (const name of ["game", "screenshots", "dossier.json"]) {
    const target = join(dir, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, "game");
  const shotsDir = join(REPO_ROOT, "screenshots");
  mustBeDirectory(gameDir, "game/");
  mustBeDirectory(shotsDir, "screenshots/");

  const out = outputDir();
  mkdirSync(out, { recursive: true });
  clearOwned(out);

  cpSync(gameDir, join(out, "game"), { recursive: true });
  cpSync(shotsDir, join(out, "screenshots"), { recursive: true });

  // Build the dossier from the copied files, not from the repository,
  // so what the dossier describes is exactly what was handed in.
  const dossier = buildDossier(out, DOSSIER_CAPS);
  if (dossier.length > DOSSIER_FILE_MAX_BYTES) {
    throw new Error(
      `main.ts: dossier.json is ${dossier.length} bytes, over the ${DOSSIER_FILE_MAX_BYTES} limit`,
    );
  }
  const dossierPath = join(out, "dossier.json");
  writeFileSync(dossierPath, dossier);

  // Verify the hand-in on disk: the dossier file must hold exactly the
  // bytes buildDossier returned, so a short write can never pass silent.
  const onDisk = readFileSync(dossierPath);
  if (!onDisk.equals(Buffer.from(dossier))) {
    throw new Error(`main.ts: ${dossierPath} does not hold the dossier built`);
  }

  console.log(`wordlink: copied game/ and screenshots/ to ${out}`);
  console.log(`wordlink: wrote ${dossierPath} (${dossier.length} bytes)`);
}

main();
