// Bootstraps BLENDSMITH: owns the screen state (start / play / end), the
// ember timer, and the input (clicks and keys). The game logic itself lives
// in forge.js; this file only wires it to the page. A ?shot= query opens a
// screenshot scene instead of a fresh shift (shots.js).

import { CONFIG } from './config.js';
import { newGame, pickTile, unpickTile, clearBuilt, strike, nextRound, tick, timeOut, currentRound } from './forge.js';
import { renderStart, renderPlay, renderEnd } from './render.js';
import { shotState } from './shots.js';
import { sound } from './sound.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let screen = 'start';
let game = newGame(seed);
let timerId = null;

function show() {
  if (screen === 'start') renderStart(root);
  else if (screen === 'play') renderPlay(root, game);
  else renderEnd(root, game);
}

function startTimer() {
  stopTimer();
  timerId = setInterval(() => {
    if (screen !== 'play' || game.over) return;
    const round = currentRound(game);
    if (round.revealed) return;
    if (tick(game, 1)) {
      timeOut(game);
      sound.failed();
      show();
      return;
    }
    if (round.timeLeft <= 5 && Number.isInteger(round.timeLeft)) sound.tick();
    show();
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) clearInterval(timerId);
  timerId = null;
}

function beginShift(freshSeed) {
  game = newGame(freshSeed === undefined ? (Date.now() % 100000) : freshSeed);
  screen = 'play';
  show();
  startTimer();
}

function advance() {
  if (nextRound(game)) {
    show();
    startTimer();
  } else {
    screen = 'end';
    stopTimer();
    show();
  }
}

// Clicks: one delegated listener for every button the screens render.
root.addEventListener('click', (ev) => {
  const el = ev.target.closest('button');
  if (!el) return;
  if (el.id === 'start-btn') { sound.forged(); beginShift(); return; }
  if (el.id === 'again-btn') { sound.forged(); beginShift(); return; }
  if (el.id === 'next-btn') { advance(); return; }
  if (el.id === 'clear-btn') { clearBuilt(game); show(); return; }
  if (el.id === 'forge-btn') {
    const rev = strike(game);
    if (rev) (rev.right ? sound.forged() : sound.failed());
    show();
    return;
  }
  if (el.dataset.tile !== undefined) {
    if (pickTile(game, Number(el.dataset.tile))) sound.tile();
    show();
    return;
  }
  if (el.classList.contains('built')) return;
});

// Keys: 1-9 tap a tile, Backspace pulls a tile back, Enter strikes the
// forge, R restarts from the end screen (or the start screen).
document.addEventListener('keydown', (ev) => {
  if (screen === 'start' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); beginShift(); return; }
  if (screen === 'end' && (ev.key === 'r' || ev.key === 'R' || ev.key === 'Enter')) { beginShift(); return; }
  if (screen !== 'play' || game.over) return;
  const round = currentRound(game);
  if (round.revealed) {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); advance(); }
    return;
  }
  if (ev.key >= '1' && ev.key <= '9') {
    const i = Number(ev.key) - 1;
    if (pickTile(game, i)) sound.tile();
    show();
  } else if (ev.key === 'Backspace') {
    ev.preventDefault();
    const built = round.built;
    if (built.length > 0) unpickTile(game, built.length - 1);
    show();
  } else if (ev.key === 'Enter') {
    ev.preventDefault();
    const rev = strike(game);
    if (rev) (rev.right ? sound.forged() : sound.failed());
    show();
  }
});

// A screenshot scene (?shot=...) renders one fixed state and never starts
// the timer; a plain load opens the start screen.
if (shot) {
  const state = shotState(shot, seed);
  screen = state.screen;
  game = state.game;
  show();
} else {
  show();
}

// A handle for the playtest (and only for the playtest): the live screen
// and game, read-only, so a browser test can assert the loop end to end
// and drive the real tiles instead of guessing at them.
window.__blendsmith = {
  get screen() { return screen; },
  get game() { return game; },
};
window.__shotReady = true;
