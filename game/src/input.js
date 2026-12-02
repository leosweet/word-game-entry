// input.js — mouse and keyboard play. Clicking a tile picks it; the arrow
// keys move a cursor and pick the tile they land on; Enter submits the
// word, Backspace drops the last letter, Escape restarts the round.
import { GRID_SIZE } from "./config.js";
import {
  pickTile,
  submitWord,
  unpickLastTile,
  startGame,
  nextRound,
  backToTitle,
} from "./state.js";

// bindInput wires the board element and the document keys to `state`,
// calling `onChange` after every move so the screen redraws.
export function bindInput(state, boardEl, onChange) {
  // The keyboard cursor: [row, col] of the tile the arrows point at.
  let cursor = [0, 0];

  boardEl.addEventListener("click", (event) => {
    const tile = event.target.closest("[data-row]");
    if (!tile) return;
    cursor = [Number(tile.dataset.row), Number(tile.dataset.col)];
    pickTile(state, cursor[0], cursor[1]);
    onChange();
  });

  document.addEventListener("keydown", (event) => {
    if (state.screen === "title" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      startGame(state);
      onChange();
      return;
    }
    if (state.screen === "roundEnd" && event.key === "Enter") {
      event.preventDefault();
      nextRound(state);
      onChange();
      return;
    }
    if (state.screen === "results" && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      backToTitle(state);
      onChange();
      return;
    }
    if (state.screen !== "playing") return;

    const [row, col] = cursor;
    let moved = null;
    if (event.key === "ArrowUp") moved = [Math.max(0, row - 1), col];
    else if (event.key === "ArrowDown") moved = [Math.min(GRID_SIZE - 1, row + 1), col];
    else if (event.key === "ArrowLeft") moved = [row, Math.max(0, col - 1)];
    else if (event.key === "ArrowRight") moved = [row, Math.min(GRID_SIZE - 1, col + 1)];

    if (moved) {
      event.preventDefault();
      cursor = moved;
      // An arrow key picks the tile it lands on, when the rules allow it.
      pickTile(state, cursor[0], cursor[1]);
      onChange();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      submitWord(state);
      onChange();
    } else if (event.key === "Backspace") {
      event.preventDefault();
      unpickLastTile(state);
      onChange();
    } else if (event.key === "Escape") {
      event.preventDefault();
      startGame(state);
      onChange();
    }
  });

  return {
    // cursorPosition is where the keyboard cursor sits (for the renderer).
    cursorPosition: () => cursor,
    // moveCursorTo lets a click keep the keyboard cursor in sync.
    moveCursorTo: (row, col) => {
      cursor = [row, col];
    },
  };
}
