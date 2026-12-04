// The forge: pure game logic, no DOM, no timers of its own. The page drives
// it (render.js) and the tests drive it (test-logic.mjs). Every function is
// a pure transition on a plain state object, so a whole shift can be replayed
// from a seed and must come out byte-identical.
//
// A shift: 10 rounds, 3 lives, 20 seconds a round. Each round shows two
// parent words and a rack of syllable tiles: the blend's own parts plus
// three decoys cut from the parents. The player taps tiles in order to
// build the blend in the forge, then strikes FORGE (or Enter). A right
// blend scores and the streak grows; a wrong one (or the ember timer
// running out) costs a life and reveals the blend. No lives left ends the
// shift early; the last round ends it in full.

import { CONFIG } from './config.js';
import { WORDS, MEANINGS } from './words.js';
import { makeRng, shuffle } from './random.js';

// Fragments cut from a parent word that are NOT one of the blend's parts:
// these are the decoy tiles. A decoy is a real piece of a parent, so it
// looks right, but it never completes the blend. Exported for the tests,
// which check every word in the hoard deals a fair rack.
export function decoysFor(word, rng) {
  const parts = new Set(word.parts);
  const seen = new Set();
  const out = [];
  const sources = [word.a, word.b];
  for (const src of sources) {
    const cuts = [
      src.slice(0, 2),
      src.slice(0, 3),
      src.slice(-3),
      src.slice(-2),
      src.slice(1, 4),
    ];
    for (const cut of cuts) {
      if (cut.length < 2) continue;
      if (parts.has(cut)) continue;
      if (seen.has(cut)) continue;
      // A decoy must never be a piece of the blend itself.
      if (word.blend.includes(cut) && word.parts.some((p) => p === cut)) continue;
      seen.add(cut);
      out.push(cut);
    }
  }
  // Shuffle the decoy pool and take three; fall back to generic fragments
  // only if a word's parents yield too few (none do in the word-hoard).
  const pool = shuffle(out, rng);
  while (pool.length < 3) pool.push(['ING', 'ED', 'ER'][pool.length]);
  return pool.slice(0, 3);
}

// Deal a shift: pick 10 words by seed, easiest first (short blends open,
// long ones close), and build each round's tile rack.
export function newGame(seed) {
  const rng = makeRng(seed);
  const picked = shuffle(WORDS, rng).slice(0, CONFIG.roundsPerGame);
  picked.sort((x, y) => x.blend.length - y.blend.length || x.parts.length - y.parts.length);
  const rounds = picked.map((word) => {
    const tiles = word.parts.map((text) => ({ text, correct: true, used: false }));
    for (const text of decoysFor(word, rng)) tiles.push({ text, correct: false, used: false });
    return { word, tiles: shuffle(tiles, rng), built: [], revealed: null, timeLeft: CONFIG.roundSeconds };
  });
  return {
    seed,
    roundIndex: 0,
    rounds,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: CONFIG.lives,
    correct: 0,
    forged: [],
    missed: [],
    over: false,
    lastGain: 0,
    lastAnswer: null,
  };
}

export function currentRound(game) {
  return game.rounds[game.roundIndex];
}

export function builtWord(game) {
  return currentRound(game).built.join('');
}

// Tap a tile: its syllable joins the forge, and the tile is spent for this
// round. A spent tile cannot be tapped twice.
export function pickTile(game, tileIndex) {
  const round = currentRound(game);
  if (game.over || round.revealed) return false;
  const tile = round.tiles[tileIndex];
  if (!tile || tile.used) return false;
  tile.used = true;
  round.built.push(tile.text);
  return true;
}

// Pull a built syllable back out of the forge (tap it, or Backspace).
export function unpickTile(game, builtIndex) {
  const round = currentRound(game);
  if (game.over || round.revealed) return false;
  const text = round.built[builtIndex];
  if (text === undefined) return false;
  round.built.splice(builtIndex, 1);
  const tile = round.tiles.find((t) => t.used && t.text === text);
  if (tile) tile.used = false;
  return true;
}

// Empty the forge (CLEAR button).
export function clearBuilt(game) {
  const round = currentRound(game);
  if (game.over || round.revealed) return;
  for (const t of round.tiles) t.used = false;
  round.built = [];
}

// Points for a right forge: letters are worth 10 each, seconds left on the
// ember timer are worth 2 each, and the streak multiplies the sum (a
// four-forge streak doubles it). The multiplier is shown, never hidden.
export function scoreFor(game, word, timeLeft) {
  const base = word.blend.length * CONFIG.pointsPerLetter;
  const timeBonus = Math.max(0, Math.floor(timeLeft)) * CONFIG.pointsPerSecondLeft;
  const mult = 1 + Math.min(game.streak, 4) * CONFIG.streakStep;
  return Math.round((base + timeBonus) * mult);
}

// Strike the forge: the built word is judged. A right blend scores, the
// streak grows, and the blend joins the forged list; a wrong one costs a
// life and reveals the blend. Either way the round closes and the shift
// moves on (or ends, when the lives or the rounds run out).
export function strike(game) {
  const round = currentRound(game);
  if (game.over || round.revealed) return null;
  const built = builtWord(game);
  const right = built === round.word.blend;
  round.revealed = { right, built, answer: round.word.blend, meaning: MEANINGS[round.word.blend] };
  game.lastAnswer = round.revealed;
  if (right) {
    game.lastGain = scoreFor(game, round.word, round.timeLeft);
    game.score += game.lastGain;
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.correct += 1;
    game.forged.push(round.word.blend);
  } else {
    game.lastGain = 0;
    game.streak = 0;
    game.lives -= 1;
    game.missed.push(round.word.blend);
  }
  return round.revealed;
}

// The ember timer ran out: the round is lost the same way a wrong forge is.
export function timeOut(game) {
  const round = currentRound(game);
  if (game.over || round.revealed) return null;
  round.revealed = { right: false, built: builtWord(game), answer: round.word.blend, meaning: MEANINGS[round.word.blend], timedOut: true };
  game.lastAnswer = round.revealed;
  game.lastGain = 0;
  game.streak = 0;
  game.lives -= 1;
  game.missed.push(round.word.blend);
  return round.revealed;
}

// Move on after a reveal: next round, or the shift ends.
export function nextRound(game) {
  if (game.over) return false;
  if (game.lives <= 0 || game.roundIndex >= game.rounds.length - 1) {
    game.over = true;
    return false;
  }
  game.roundIndex += 1;
  game.lastAnswer = null;
  return true;
}

// One second of ember time passes. Returns true when the timer hits zero.
export function tick(game, seconds) {
  const round = currentRound(game);
  if (game.over || round.revealed) return false;
  round.timeLeft = Math.max(0, round.timeLeft - seconds);
  return round.timeLeft <= 0;
}

export function rankFor(score) {
  let rank = CONFIG.ranks[0];
  for (const r of CONFIG.ranks) if (score >= r.at) rank = r;
  return rank.title;
}
