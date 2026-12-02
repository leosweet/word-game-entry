// render.js — draws every screen of WORDLINK into the page's DOM: the
// title and how-to-play screen, the board in play, the between-rounds
// screen and the results screen. It only reads state, never changes it.
import { GRID_SIZE, ROUND_SECONDS, TOTAL_ROUNDS, multiplierForChain } from "./config.js";
import { WORD_COUNT } from "./words.js";
import {
  currentWord,
  isEchoTile,
  isSelectedTile,
  selectionOrder,
  reachableTiles,
} from "./state.js";

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

// formatTime turns seconds left into "1:23".
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// renderTitle draws the title screen: name, the twist, and the rules,
// controls and twist in three clear lines, plus the Start button.
function renderTitle(state, root) {
  const wrap = el("div", "screen title-screen");
  wrap.append(
    el("p", "kicker", "A WORD GAME ABOUT ECHOES"),
    el("h1", "game-title", "WORDLINK"),
    el("p", "tagline", "Every word must echo the last one."),
    el("p", "subtitle", "Chain words across the board. The longer the chain, the bigger the multiplier."),
  );

  const howto = el("div", "howto");
  howto.append(el("h2", "", "How to play"));
  const rules = el("ul", "howto-list");
  rules.append(
    howtoRow("Rules", "Tap touching letters to spell a word of 3+ letters, then Enter to score it. 90 seconds a round, 3 rounds."),
    howtoRow("Twist — the echo", "After your first word, each new word must reuse a glowing tile from the word before it. Those glowing tiles are the echo."),
    howtoRow("Chain & score", "Every word in a row grows the chain: ×1, ×2, ×3, ×4, ×5. A wrong word breaks the chain. Rare letters score more."),
    howtoRow("Controls", "Mouse: click tiles. Keyboard: arrow keys pick tiles, Enter submits, Backspace undoes a letter, Esc restarts."),
  );
  howto.append(rules);
  howto.append(el("p", "wordcount", `${WORD_COUNT.toLocaleString("en-US")} words in the list — spell any of them.`));
  wrap.append(howto);

  const start = el("button", "big-button", "▶  Start game");
  start.id = "start-button";
  start.addEventListener("click", () => {
    document.dispatchEvent(new CustomEvent("wordlink:start"));
  });
  wrap.append(start);
  wrap.append(el("p", "hint", "or press Enter"));
  root.append(wrap);
}

function howtoRow(label, text) {
  const li = el("li", "howto-row");
  li.append(el("strong", "howto-label", label), el("span", "howto-text", text));
  return li;
}

// renderBoard draws the 4x4 letter grid with echo glow, selection order
// numbers, reachable-tile hints and the keyboard cursor.
function renderBoard(state, root, cursor) {
  const board = el("div", "board");
  board.id = "board";
  const reachable = reachableTiles(state);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const tile = el("button", "tile", state.board[r][c]);
      tile.type = "button";
      tile.dataset.row = String(r);
      tile.dataset.col = String(c);
      tile.setAttribute("aria-label", `Tile ${state.board[r][c]} at row ${r + 1}, column ${c + 1}`);
      if (isEchoTile(state, r, c)) tile.classList.add("echo");
      if (isSelectedTile(state, r, c)) tile.classList.add("selected");
      if (cursor && cursor[0] === r && cursor[1] === c) tile.classList.add("cursor");
      if (reachable && reachable.some(([rr, cc]) => rr === r && cc === c)) {
        tile.classList.add("reachable");
      }
      const order = selectionOrder(state, r, c);
      if (order > 0) {
        const badge = el("span", "pick-order", String(order));
        tile.append(badge);
      }
      board.append(tile);
    }
  }
  root.append(board);
}

// renderPlaying draws the in-play screen: timer, score, chain, the word
// being spelled, the board, the feedback line and the word history.
function renderPlaying(state, root, cursor) {
  const wrap = el("div", "screen play-screen");

  const top = el("div", "topbar");
  const round = el("div", "stat", `Round ${state.round} / ${TOTAL_ROUNDS}`);
  round.classList.add("stat-round");
  const timer = el("div", "stat stat-timer", `⏱ ${formatTime(state.secondsLeft)}`);
  if (state.secondsLeft <= 10) timer.classList.add("urgent");
  const score = el("div", "stat stat-score", `Score ${state.score}`);
  const chain = el("div", "stat stat-chain", `Chain ${state.chain} · ×${multiplierForChain(Math.max(state.chain, 1))}`);
  top.append(round, timer, score, chain);
  wrap.append(top);

  const timerBar = el("div", "timer-bar");
  const fill = el("div", "timer-fill");
  fill.style.width = `${(state.secondsLeft / ROUND_SECONDS) * 100}%`;
  if (state.secondsLeft <= 10) fill.classList.add("urgent");
  timerBar.append(fill);
  wrap.append(timerBar);

  const word = currentWord(state);
  const wordLine = el("div", "current-word", word === "" ? "Pick letters…" : word);
  if (word !== "") wordLine.classList.add("has-word");
  wrap.append(wordLine);

  const echoHint = el("p", "echo-hint",
    state.chain === 0
      ? "First word: any touching letters, 3+ long."
      : `Echo: your next word must reuse a glowing tile from “${state.lastWord}”.`);
  wrap.append(echoHint);

  renderBoard(state, wrap, cursor);

  const actions = el("div", "actions");
  const submit = el("button", "action-button submit-button", "✓ Submit (Enter)");
  submit.addEventListener("click", () => {
    document.dispatchEvent(new CustomEvent("wordlink:submit"));
  });
  const undo = el("button", "action-button", "⌫ Undo (Backspace)");
  undo.addEventListener("click", () => {
    document.dispatchEvent(new CustomEvent("wordlink:undo"));
  });
  const restart = el("button", "action-button", "↺ Restart (Esc)");
  restart.addEventListener("click", () => {
    document.dispatchEvent(new CustomEvent("wordlink:restart"));
  });
  actions.append(submit, undo, restart);
  wrap.append(actions);

  const message = el("p", "message", state.message);
  if (state.messageKind) message.classList.add(state.messageKind);
  wrap.append(message);

  if (state.wordsPlayed.length > 0) {
    const history = el("div", "history");
    history.append(el("h3", "", "Words this game"));
    const list = el("ul", "history-list");
    for (const entry of [...state.wordsPlayed].slice(-6).reverse()) {
      list.append(el("li", "", `${entry.word} — +${entry.points} (chain ${entry.chain})`));
    }
    history.append(list);
    wrap.append(history);
  }
  root.append(wrap);
}

// renderRoundEnd draws the between-rounds screen with the round score.
function renderRoundEnd(state, root) {
  const wrap = el("div", "screen round-screen");
  wrap.append(
    el("p", "kicker", `ROUND ${state.round} OVER`),
    el("h1", "big-number", `+${state.roundScore}`),
    el("p", "tagline", `Round ${state.round} scored ${state.roundScore} points.`),
    el("p", "subtitle", `Total so far: ${state.score} · Longest chain: ${state.longestChain}`),
  );
  if (state.bestWord) {
    wrap.append(el("p", "subtitle", `Best word so far: “${state.bestWord.word}” (+${state.bestWord.points})`));
  }
  const next = el("button", "big-button", `▶  Round ${state.round + 1}`);
  next.addEventListener("click", () => {
    document.dispatchEvent(new CustomEvent("wordlink:next-round"));
  });
  wrap.append(next);
  wrap.append(el("p", "hint", "or press Enter"));
  root.append(wrap);
}

// renderResults draws the final screen: total, longest chain, best word.
function renderResults(state, root) {
  const wrap = el("div", "screen results-screen");
  wrap.append(
    el("p", "kicker", "GAME OVER"),
    el("h1", "game-title", "WORDLINK"),
    el("p", "tagline", "Three rounds, every word an echo of the last."),
    el("h2", "big-number", `${state.score}`),
    el("p", "subtitle", "Total score"),
  );
  const stats = el("div", "results-stats");
  stats.append(
    resultStat("Longest chain", `${state.longestChain} words`),
    resultStat("Best word", state.bestWord ? `“${state.bestWord.word}” +${state.bestWord.points}` : "—"),
    resultStat("Words played", String(state.wordsPlayed.length)),
  );
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    stats.append(resultStat(`Round ${i + 1}`, `+${state.roundScores[i] ?? 0}`));
  }
  wrap.append(stats);

  if (state.wordsPlayed.length > 0) {
    const history = el("div", "history");
    history.append(el("h3", "", "Your best words"));
    const list = el("ul", "history-list");
    const best = [...state.wordsPlayed].sort((a, b) => b.points - a.points).slice(0, 5);
    for (const entry of best) {
      list.append(el("li", "", `${entry.word} — +${entry.points} (chain ${entry.chain})`));
    }
    history.append(list);
    wrap.append(history);
  }

  const again = el("button", "big-button", "↺  Play again");
  again.addEventListener("click", () => {
    document.dispatchEvent(new CustomEvent("wordlink:again"));
  });
  wrap.append(again);
  wrap.append(el("p", "hint", "or press Enter"));
  root.append(wrap);
}

function resultStat(label, value) {
  const box = el("div", "result-stat");
  box.append(el("div", "result-label", label), el("div", "result-value", value));
  return box;
}

// render draws whichever screen `state.screen` names, into `root`.
export function render(state, root, cursor) {
  root.innerHTML = "";
  if (state.screen === "title") renderTitle(state, root);
  else if (state.screen === "playing") renderPlaying(state, root, cursor);
  else if (state.screen === "roundEnd") renderRoundEnd(state, root);
  else if (state.screen === "results") renderResults(state, root);
}
