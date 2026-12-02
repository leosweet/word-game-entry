// state.js — the whole game state and its rules, with no DOM in it, so
// the rules can be tested on their own. Screens: "title", "playing",
// "roundEnd" (between rounds), "results". The twist: after the first word
// of a round, every new word must reuse at least one tile position of the
// previous word — those glowing positions are the word's "echo".
import {
  GRID_SIZE,
  MIN_WORD_LENGTH,
  ROUND_SECONDS,
  TOTAL_ROUNDS,
  LETTER_POINTS,
  multiplierForChain,
} from "./config.js";
import { isWord } from "./words.js";
import { newBoard } from "./letters.js";

export const SCREENS = ["title", "playing", "roundEnd", "results"];

// newGameState starts a fresh game on a board dealt by `dealLetter`.
export function newGameState(dealLetter) {
  return {
    screen: "title",
    round: 1,
    board: newBoard(dealLetter),
    selection: [], // [[row, col], ...] in the order picked, this word
    echoTiles: [], // [[row, col], ...] positions of the previous word
    chain: 0, // words in the current unbroken chain
    longestChain: 0,
    score: 0,
    roundScore: 0,
    roundScores: [],
    bestWord: null, // { word, points }
    wordsPlayed: [], // [{ word, points, chain }] newest last
    secondsLeft: ROUND_SECONDS,
    message: "",
    messageKind: "", // "", "good", "bad"
    lastWord: null,
    dealLetter,
  };
}

// currentWord reads the letters under the current selection.
export function currentWord(state) {
  return state.selection.map(([r, c]) => state.board[r][c]).join("");
}

// wordPoints scores a word: letter points, times the chain multiplier.
export function wordPoints(word, chainLength) {
  let base = 0;
  for (const letter of word) base += LETTER_POINTS[letter] ?? 1;
  return base * 10 * multiplierForChain(chainLength);
}

// canPickTile says whether (row, col) may join the current selection:
// inside the board, not already picked, and next to the last picked tile.
export function canPickTile(state, row, col) {
  if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) return false;
  if (state.selection.some(([r, c]) => r === row && c === col)) return false;
  if (state.selection.length === 0) return true;
  const [lastRow, lastCol] = state.selection[state.selection.length - 1];
  return Math.abs(lastRow - row) <= 1 && Math.abs(lastCol - col) <= 1;
}

// pickTile adds a tile to the current word when the rules allow it.
export function pickTile(state, row, col) {
  if (state.screen !== "playing") return false;
  if (!canPickTile(state, row, col)) return false;
  state.selection.push([row, col]);
  state.message = "";
  return true;
}

// unpickLastTile drops the most recently picked tile (Backspace).
export function unpickLastTile(state) {
  state.selection.pop();
  state.message = "";
}

// clearSelection drops the whole current word without scoring it.
export function clearSelection(state) {
  state.selection = [];
}

// checkWord validates the current word and names the problem, if any:
// too short, not in the word list, or (past the first word of a chain)
// missing every echo tile of the previous word.
export function checkWord(state) {
  const word = currentWord(state);
  if (word.length < MIN_WORD_LENGTH) {
    return { ok: false, reason: `"${word}" is too short — words need ${MIN_WORD_LENGTH}+ letters.` };
  }
  if (!isWord(word)) {
    return { ok: false, reason: `"${word}" is not in the word list.` };
  }
  if (state.chain > 0 && state.echoTiles.length > 0) {
    const echoes = state.selection.some(([r, c]) =>
      state.echoTiles.some(([er, ec]) => er === r && ec === c),
    );
    if (!echoes) {
      return { ok: false, reason: `No echo! The next word must reuse a glowing tile from "${state.lastWord}".` };
    }
  }
  return { ok: true, word };
}

// submitWord scores the current word when it is valid, refills its tiles
// with fresh letters, and grows the chain. A bad word breaks the chain.
export function submitWord(state) {
  if (state.screen !== "playing") return { ok: false, reason: "" };
  const checked = checkWord(state);
  if (!checked.ok) {
    state.chain = 0;
    state.echoTiles = [];
    state.selection = [];
    state.message = checked.reason;
    state.messageKind = "bad";
    return { ok: false, reason: checked.reason };
  }
  const word = checked.word;
  const newChain = state.chain + 1;
  const points = wordPoints(word, newChain);
  const used = [...state.selection];
  state.score += points;
  state.roundScore += points;
  state.chain = newChain;
  state.longestChain = Math.max(state.longestChain, newChain);
  if (!state.bestWord || points > state.bestWord.points) {
    state.bestWord = { word, points };
  }
  state.wordsPlayed.push({ word, points, chain: newChain });
  state.lastWord = word;
  // Refill the used tiles, then mark their positions as the new echo.
  for (const [r, c] of used) state.board[r][c] = state.dealLetter();
  state.echoTiles = used;
  state.selection = [];
  state.message = `+${points} — "${word}" ×${multiplierForChain(newChain)} chain ${newChain}`;
  state.messageKind = "good";
  return { ok: true, word, points, chain: newChain };
}

// startRound begins round `round` on a fresh board with the chain reset.
export function startRound(state, round) {
  state.round = round;
  state.board = newBoard(state.dealLetter);
  state.selection = [];
  state.echoTiles = [];
  state.chain = 0;
  state.roundScore = 0;
  state.secondsLeft = ROUND_SECONDS;
  state.message = round === 1 ? "Spell your first word — any tiles!" : `Round ${round}: fresh board, fresh chain.`;
  state.messageKind = "";
  state.screen = "playing";
}

// endRound closes the round: the round score is banked and the game moves
// to the between-rounds screen, or to the results after the last round.
export function endRound(state) {
  state.roundScores.push(state.roundScore);
  state.selection = [];
  state.screen = state.round >= TOTAL_ROUNDS ? "results" : "roundEnd";
}

// tick advances the clock by one second; at zero the round ends.
export function tick(state) {
  if (state.screen !== "playing") return;
  state.secondsLeft -= 1;
  if (state.secondsLeft <= 0) {
    state.secondsLeft = 0;
    endRound(state);
  }
}

// startGame begins round 1 from the title screen.
export function startGame(state) {
  startRound(state, 1);
}

// nextRound starts the round after the one just played.
export function nextRound(state) {
  startRound(state, state.round + 1);
}

// backToTitle returns to the title screen and resets the game.
export function backToTitle(state) {
  const fresh = newGameState(state.dealLetter);
  Object.assign(state, fresh);
}

// isEchoTile reports whether (row, col) is one of the glowing echo tiles.
export function isEchoTile(state, row, col) {
  return state.echoTiles.some(([r, c]) => r === row && c === col);
}

// isSelectedTile reports whether (row, col) is in the current word.
export function isSelectedTile(state, row, col) {
  return state.selection.some(([r, c]) => r === row && c === col);
}

// selectionOrder gives the pick order (1-based) of a selected tile.
export function selectionOrder(state, row, col) {
  const i = state.selection.findIndex(([r, c]) => r === row && c === col);
  return i === -1 ? 0 : i + 1;
}

// reachableTiles lists the tiles the next pick may legally take: the
// neighbours of the last picked tile that are not already picked.
export function reachableTiles(state) {
  if (state.selection.length === 0) return null; // any tile may start
  const [lastRow, lastCol] = state.selection[state.selection.length - 1];
  return neighboursOfSelection(state, lastRow, lastCol);
}

function neighboursOfSelection(state, row, col) {
  const out = [];
  for (let r = row - 1; r <= row + 1; r++) {
    for (let c = col - 1; c <= col + 1; c++) {
      if (r === row && c === col) continue;
      if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) continue;
      if (state.selection.some(([sr, sc]) => sr === r && sc === c)) continue;
      out.push([r, c]);
    }
  }
  return out;
}
