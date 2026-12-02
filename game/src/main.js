// main.js — the bootstrap: builds the state, draws the screen, runs the
// clock, and wires the buttons. `?shot=start|play|end` stages a
// screenshot scene instead of a fresh game; `?selftest=1` runs a scripted
// rules check and writes PASS/FAIL lines into #selftest for headless runs.
import { ROUND_SECONDS } from "./config.js";
import { makeLetterDealer } from "./letters.js";
import {
  newGameState,
  startGame,
  nextRound,
  backToTitle,
  submitWord,
  unpickLastTile,
  pickTile,
  tick,
  currentWord,
} from "./state.js";
import { render } from "./render.js";
import { bindInput } from "./input.js";
import { applyShot, SHOT_BOARD } from "./shots.js";

// seedFromQuery reads ?seed= (default 1) so a board is reproducible.
function seedFromQuery() {
  const seed = Number(new URLSearchParams(location.search).get("seed"));
  return Number.isInteger(seed) && seed > 0 ? seed : 1;
}

const root = document.getElementById("app");
const dealLetter = makeLetterDealer(seedFromQuery());
const state = newGameState(dealLetter);

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) applyShot(state, shot);

const input = bindInput(state, root, draw);
let clock = null;

function draw() {
  render(state, root, state.screen === "playing" ? input.cursorPosition() : null);
  const playing = state.screen === "playing";
  if (playing && clock === null) {
    clock = setInterval(() => {
      tick(state);
      draw();
      if (state.screen !== "playing") {
        clearInterval(clock);
        clock = null;
      }
    }, 1000);
  }
  if (!playing && clock !== null) {
    clearInterval(clock);
    clock = null;
  }
}

// The buttons dispatch these; the keyboard path calls the same functions.
document.addEventListener("wordlink:start", () => {
  startGame(state);
  draw();
});
document.addEventListener("wordlink:submit", () => {
  submitWord(state);
  draw();
});
document.addEventListener("wordlink:undo", () => {
  unpickLastTile(state);
  draw();
});
document.addEventListener("wordlink:restart", () => {
  startGame(state);
  draw();
});
document.addEventListener("wordlink:next-round", () => {
  nextRound(state);
  draw();
});
document.addEventListener("wordlink:again", () => {
  backToTitle(state);
  draw();
});

draw();

// ---- self-test: ?selftest=1 plays scripted moves through the real rules
// and reports PASS/FAIL lines into #selftest (read by --dump-dom).
if (params.get("selftest") === "1") runSelfTest();

function runSelfTest() {
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? "PASS" : "FAIL"} ${name}`);
  try {
    // A fixed board and a dealer that always returns E, so refills are known.
    const test = newGameState(() => "E");
    test.board = SHOT_BOARD.map((row) => [...row]);
    test.screen = "playing";
    test.secondsLeft = ROUND_SECONDS;

    // 1. Spell WORD across the top row and submit it: +80, chain 1.
    for (let c = 0; c < 4; c++) pickTile(test, 0, c);
    check("current word is WORD", currentWord(test) === "WORD");
    const first = submitWord(test);
    check("WORD scores 80 at chain 1", first.ok && first.points === 80 && first.chain === 1);
    check("echo tiles are WORD positions", test.echoTiles.length === 4);

    // 2. A word that touches no echo tile is refused and breaks the chain.
    for (let c = 0; c < 4; c++) pickTile(test, 2, c); // PLAY, row 2
    const refused = submitWord(test);
    check("PLAY without echo is refused", !refused.ok && /echo/i.test(refused.reason));
    check("chain breaks on a bad word", test.chain === 0);

    // 3. EAT reuses the refilled echo tile (0,0) and scores 30.
    pickTile(test, 0, 0);
    pickTile(test, 1, 0);
    pickTile(test, 1, 1);
    check("current word is EAT", currentWord(test) === "EAT");
    const third = submitWord(test);
    check("EAT scores 30 at chain 1", third.ok && third.points === 30 && third.chain === 1);

    // 4. A two-letter word is too short.
    pickTile(test, 3, 0);
    pickTile(test, 3, 1);
    const short = submitWord(test);
    check("two letters are too short", !short.ok && /short/i.test(short.reason));

    // 5. The clock ends the round at zero.
    test.secondsLeft = 1;
    tick(test);
    check("round ends at zero seconds", test.screen === "roundEnd" && test.roundScores[0] === 110);
  } catch (err) {
    lines.push(`FAIL exception: ${err.message}`);
  }
  const pre = document.createElement("pre");
  pre.id = "selftest";
  pre.textContent = lines.join("\n");
  document.body.append(pre);
}
