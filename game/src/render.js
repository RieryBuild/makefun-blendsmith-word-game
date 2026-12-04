// The screen: every pixel the player sees, drawn as DOM. One render
// function per state (start, play, end), each reading the same game object
// forge.js owns, so what the screenshots show is exactly what the player
// plays. No canvas: big readable type on a charcoal forge, molten gold for
// what matters, ember orange for what is running out.

import { CONFIG } from './config.js';
import { MEANINGS } from './words.js';
import { builtWord, currentRound, rankFor } from './forge.js';

const $ = (sel, root) => (root || document).querySelector(sel);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function livesRow(lives) {
  let out = '';
  for (let i = 0; i < CONFIG.lives; i++) out += `<span class="life${i < lives ? '' : ' spent'}">&#9679;</span>`;
  return out;
}

function hud(game) {
  const round = currentRound(game);
  const pct = Math.max(0, Math.min(100, (round.timeLeft / CONFIG.roundSeconds) * 100));
  const hot = pct <= 25 ? ' hot' : '';
  return `
  <header class="hud">
    <div class="hud-cell"><span class="hud-label">ROUND</span><span class="hud-value">${game.roundIndex + 1}/${game.rounds.length}</span></div>
    <div class="hud-cell"><span class="hud-label">SCORE</span><span class="hud-value gold">${game.score}</span></div>
    <div class="hud-cell"><span class="hud-label">STREAK</span><span class="hud-value">&times;${game.streak}</span></div>
    <div class="hud-cell"><span class="hud-label">LIVES</span><span class="hud-value lives">${livesRow(game.lives)}</span></div>
  </header>
  <div class="ember${hot}" role="timer" aria-label="time left"><div class="ember-fill" style="width:${pct}%"></div><span class="ember-text">${Math.ceil(round.timeLeft)}s</span></div>`;
}

function tileButton(tile, i) {
  return `<button class="tile${tile.used ? ' used' : ''}" data-tile="${i}" ${tile.used ? 'disabled' : ''}><span class="tile-key">${i + 1}</span>${esc(tile.text)}</button>`;
}

export function renderStart(root) {
  root.innerHTML = `
  <section class="screen start">
    <p class="kicker">A WORD-FORGE GAME</p>
    <h1 class="title">BLEND<span class="gold">SMITH</span></h1>
    <p class="tagline">Forge new words from old ones.</p>
    <div class="howto">
      <h2>HOW TO PLAY</h2>
      <ol>
        <li><strong>Two old words</strong> are given, e.g. <b>SMOKE</b> + <b>FOG</b>.</li>
        <li><strong>Tap syllable tiles</strong> to build their blend in the forge.</li>
        <li><strong>Strike FORGE</strong> (or press Enter). A true blend scores; a wrong one costs a life.</li>
      </ol>
      <div class="example">
        <div class="example-words"><span>SMOKE</span><span class="plus">+</span><span>FOG</span><span class="arrow">&rarr;</span><span class="blend">SMOG</span></div>
        <p class="example-note">SMOG is smoky fog over a city. Ten rounds, three lives, twenty seconds a round. Fast forges and long streaks pay double.</p>
      </div>
      <p class="controls">CONTROLS &mdash; click tiles (or keys 1&ndash;9) &middot; Backspace takes a tile back &middot; Enter strikes the forge &middot; R restarts</p>
    </div>
    <button class="big-btn" id="start-btn">START FORGING</button>
    <p class="foot">Ten blends a shift. No two shifts deal the same words.</p>
  </section>`;
}

export function renderPlay(root, game) {
  const round = currentRound(game);
  const word = round.word;
  const built = builtWord(game);
  const rev = round.revealed;
  const slots = rev
    ? `<div class="forge built ${rev.right ? 'right' : 'wrong'}">${esc(rev.built || '&mdash;')}</div>`
    : `<div class="forge built">${built ? esc(built) : '<span class="ghost">tap tiles to build the blend&hellip;</span>'}</div>`;
  const feedback = !rev ? '' : rev.right
    ? `<div class="feedback right"><strong>&#10003; FORGED! +${game.lastGain} pts</strong><span>${esc(word.blend)} &mdash; ${esc(MEANINGS[word.blend])}</span></div>`
    : `<div class="feedback wrong"><strong>&#10007; ${rev.timedOut ? 'THE EMBER DIED' : 'NOT THE BLEND'}</strong><span>The blend was <b>${esc(word.blend)}</b> &mdash; ${esc(MEANINGS[word.blend])}</span></div>`;
  const nextLabel = game.lives <= 0 || game.roundIndex >= game.rounds.length - 1 ? 'SEE THE SHIFT&rsquo;S END' : 'NEXT BLEND &rarr;';
  root.innerHTML = `
  <section class="screen play">
    ${hud(game)}
    <div class="parents">
      <div class="parent-word">${esc(word.a)}</div>
      <div class="plus">+</div>
      <div class="parent-word">${esc(word.b)}</div>
      <div class="arrow">&rarr;</div>
      <div class="mystery">?</div>
    </div>
    <p class="prompt">Forge their blend &mdash; one new word from the two old ones.</p>
    ${slots}
    <div class="rack" role="group" aria-label="syllable tiles">${round.tiles.map(tileButton).join('')}</div>
    <div class="actions">
      <button class="btn" id="clear-btn" ${rev || !built ? 'disabled' : ''}>CLEAR</button>
      <button class="btn forge-btn" id="forge-btn" ${rev || !built ? 'disabled' : ''}>STRIKE THE FORGE</button>
    </div>
    ${feedback}
    ${rev ? `<button class="big-btn" id="next-btn">${nextLabel}</button>` : ''}
  </section>`;
}

export function renderEnd(root, game) {
  const acc = game.rounds.length ? Math.round((game.correct / game.rounds.length) * 100) : 0;
  const forged = game.forged.length
    ? game.forged.map((w) => `<li><b>${esc(w)}</b><span>${esc(MEANINGS[w])}</span></li>`).join('')
    : '<li><span>No blend was forged this shift.</span></li>';
  const missed = game.missed.length
    ? `<h2>THE ONES THAT GOT AWAY</h2><ul class="forged-list missed-list">${game.missed.map((w) => `<li><b>${esc(w)}</b><span>${esc(MEANINGS[w])}</span></li>`).join('')}</ul>`
    : '';
  root.innerHTML = `
  <section class="screen end">
    <p class="kicker">THE SHIFT IS OVER</p>
    <h1 class="rank">${esc(rankFor(game.score))}</h1>
    <p class="final-score"><span class="hud-label">FINAL SCORE</span><span class="score-big gold">${game.score}</span></p>
    <div class="stats">
      <div class="stat"><span class="hud-label">FORGED</span><span class="hud-value">${game.correct}/${game.rounds.length}</span></div>
      <div class="stat"><span class="hud-label">ACCURACY</span><span class="hud-value">${acc}%</span></div>
      <div class="stat"><span class="hud-label">BEST STREAK</span><span class="hud-value">&times;${game.bestStreak}</span></div>
    </div>
    <h2>WORDS FORGED</h2>
    <ul class="forged-list">${forged}</ul>
    ${missed}
    <button class="big-btn" id="again-btn">FORGE ANOTHER SHIFT (R)</button>
    <p class="foot">Ten blends a shift. No two shifts deal the same words.</p>
  </section>`;
}
