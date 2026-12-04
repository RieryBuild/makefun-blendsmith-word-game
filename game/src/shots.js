// Screenshot scenes: fixed states the screenshot taker can open with a
// query (?shot=start|play|forged|end&seed=N), so the four screenshots are
// reproducible from one seed and show the game as it is actually played.
// The scenes drive the same forge.js logic the player drives — no staged
// markup, no hand-made states.

import { newGame, pickTile, strike, nextRound, currentRound } from './forge.js';

// Play a round correctly: tap the blend's own parts, in order, then strike.
function forgeCorrectly(game) {
  const round = currentRound(game);
  for (const part of round.word.parts) {
    const i = round.tiles.findIndex((t) => !t.used && t.text === part);
    if (i >= 0) pickTile(game, i);
  }
  strike(game);
}

// Play a round wrong on purpose: tap one decoy tile, then strike.
function forgeWrongly(game) {
  const round = currentRound(game);
  const wrong = round.tiles.findIndex((t) => !t.correct && !t.used);
  if (wrong >= 0) pickTile(game, wrong);
  strike(game);
}

export function shotState(shot, seed) {
  const game = newGame(seed);
  if (shot === 'start') return { screen: 'start', game };
  if (shot === 'play') {
    // A round in progress: the first true part already in the forge, the
    // rest of the rack waiting, the ember timer still full.
    const round = currentRound(game);
    const first = round.tiles.findIndex((t) => t.correct);
    if (first >= 0) pickTile(game, first);
    return { screen: 'play', game };
  }
  if (shot === 'forged') {
    forgeCorrectly(game);
    return { screen: 'play', game };
  }
  if (shot === 'end') {
    // A full shift, played well then badly: forge the first six blends
    // right and the rest wrong, so the end screen shows a real rank, a
    // real accuracy and a real list of forged words.
    for (let r = 0; r < game.rounds.length && !game.over; r++) {
      if (r < 6) forgeCorrectly(game);
      else forgeWrongly(game);
      nextRound(game);
    }
    game.over = true;
    return { screen: 'end', game };
  }
  return { screen: 'start', game };
}
