// config.js — the fixed numbers of WORDLINK, in one place so tuning never
// means hunting through the game logic.
export const GRID_SIZE = 4; // the board is GRID_SIZE x GRID_SIZE
export const MIN_WORD_LENGTH = 3; // a word needs at least this many letters
export const ROUND_SECONDS = 90; // one round lasts this long
export const TOTAL_ROUNDS = 3; // a game is this many rounds
export const MAX_MULTIPLIER = 5; // the chain multiplier stops growing here

// Letter points, Scrabble-style: common letters are cheap, rare ones pay.
export const LETTER_POINTS = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// How often each letter shows up when the board refills, as bag weights.
export const LETTER_WEIGHTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1,
  L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2,
  W: 2, X: 1, Y: 2, Z: 1,
};

// The chain multiplier for a chain of this length (1 = first word of a chain).
export function multiplierForChain(chainLength) {
  return Math.min(Math.max(chainLength, 1), MAX_MULTIPLIER);
}
