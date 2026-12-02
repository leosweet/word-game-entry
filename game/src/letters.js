// letters.js — the letter bag and the board. A small seeded RNG so a
// screenshot shot (or a test) can rebuild the exact same board, and a
// weighted draw so common letters show up more often than rare ones.
import { GRID_SIZE, LETTER_WEIGHTS } from "./config.js";

// mulberry32: a tiny deterministic RNG. `seed` is any integer.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The flat bag of letters built from LETTER_WEIGHTS, shuffled by `rng`.
function buildBag(rng) {
  const bag = [];
  for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
    for (let i = 0; i < weight; i++) bag.push(letter);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

// drawLetter hands out letters from a shuffled bag, reshuffling when empty.
export function makeLetterDealer(seed) {
  const rng = makeRng(seed);
  let bag = buildBag(rng);
  let at = 0;
  return function drawLetter() {
    if (at >= bag.length) {
      bag = buildBag(rng);
      at = 0;
    }
    return bag[at++];
  };
}

// newBoard fills a GRID_SIZE x GRID_SIZE board with fresh letters.
export function newBoard(dealLetter) {
  const board = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const row = [];
    for (let c = 0; c < GRID_SIZE; c++) row.push(dealLetter());
    board.push(row);
  }
  return board;
}

// neighboursOf returns the [row, col] cells next to (row, col), diagonals
// included, inside the board.
export function neighboursOf(row, col) {
  const out = [];
  for (let r = row - 1; r <= row + 1; r++) {
    for (let c = col - 1; c <= col + 1; c++) {
      if (r === row && c === col) continue;
      if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) out.push([r, c]);
    }
  }
  return out;
}

// isAdjacentTo reports whether (row, col) touches any cell in `cells`.
export function isAdjacentTo(row, col, cells) {
  return cells.some(([r, c]) => Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1);
}
