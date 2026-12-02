// shots.js — the three screenshot scenes, each played forward through the
// real rules from a fresh board, so every frame is what a short game
// really looks like and the same seed always gives the same frame.
// `?shot=start` shows the title and how-to-play screen, `?shot=play` a
// round in progress with a chain and glowing echo tiles, `?shot=end` the
// results screen after three rounds.
import { newGameState, submitWord, pickTile, tick } from "./state.js";

// The fixed board every shot shares: each row spells a word, so a shot's
// play is one a real game could reach.
export const SHOT_BOARD = [
  ["W", "O", "R", "D"],
  ["A", "T", "E", "S"],
  ["L", "I", "N", "K"],
  ["P", "L", "A", "Y"],
];

// The refill letters the shots' dealer hands out, in order: after WORD
// the top row becomes STAR, after STAR it becomes PLAY, after PLAY it
// becomes RATE. Twelve letters a round, so the cycle realigns each round.
const SHOT_REFILLS = ["S", "T", "A", "R", "P", "L", "A", "Y", "R", "A", "T", "E"];

// makeShotDealer returns a dealer that cycles SHOT_REFILLS forever.
function makeShotDealer() {
  let at = 0;
  return () => SHOT_REFILLS[at++ % SHOT_REFILLS.length];
}

// resetRoundForShot starts `round` on the fixed board with the chain
// reset, without dealing a fresh board (startRound would eat the dealer).
function resetRoundForShot(state, round) {
  state.round = round;
  state.board = SHOT_BOARD.map((row) => [...row]);
  state.selection = [];
  state.echoTiles = [];
  state.chain = 0;
  state.roundScore = 0;
  state.secondsLeft = 90;
  state.message = "";
  state.messageKind = "";
  state.screen = "playing";
}

// playTopRowWord spells the word across the top row and submits it.
function playTopRowWord(state) {
  for (let c = 0; c < 4; c++) pickTile(state, 0, c);
  return submitWord(state);
}

// playOneRound plays WORD, then STAR, then PLAY on the fixed board:
// +80, +80, +270 = 430 points, chain 3.
function playOneRound(state, round) {
  resetRoundForShot(state, round);
  playTopRowWord(state); // WORD: 80, chain 1
  playTopRowWord(state); // STAR: 80, chain 2
  playTopRowWord(state); // PLAY: 270, chain 3
}

// applyShot mutates `state` into the state the `shot` query asks for:
// "start" (title), "play" (mid-round) or "end" (results). Unknown shots
// leave the title screen alone.
export function applyShot(state, shot) {
  if (shot === "start") {
    state.board = SHOT_BOARD.map((row) => [...row]);
    state.screen = "title";
    return true;
  }
  if (shot === "play") {
    // Round 1 in progress: WORD (+80) and STAR (+80) scored, chain 2,
    // and "PL" of PLAY is being spelled next, on glowing echo tiles.
    state.dealLetter = makeShotDealer();
    playOneRound(state, 1);
    state.selection = [];
    pickTile(state, 0, 0);
    pickTile(state, 0, 1);
    state.secondsLeft = 47;
    return true;
  }
  if (shot === "end") {
    // Three full rounds, each WORD + STAR + PLAY = 430 points.
    state.dealLetter = makeShotDealer();
    playOneRound(state, 1);
    state.secondsLeft = 1;
    tick(state); // round 1 ends -> roundEnd screen
    playOneRound(state, 2);
    state.secondsLeft = 1;
    tick(state); // round 2 ends -> roundEnd screen
    playOneRound(state, 3);
    state.secondsLeft = 1;
    tick(state); // round 3 ends -> results screen
    return true;
  }
  return false;
}

// newShotState builds a fresh state already placed in the `shot` state.
export function newShotState(dealLetter, shot) {
  const state = newGameState(dealLetter);
  applyShot(state, shot);
  return state;
}
