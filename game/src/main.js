// Tidebound entry point: input wiring, Morvain's animated turn, the ambient
// sea, and deterministic ?shot= scenes used for the store screenshots.
import {
  newMatch, playCard, attack, endTurn, drainEvents, summon, cardOf, log,
} from './state.js';
import { chooseAiAction } from './ai.js';
import { renderAll, titleHtml, endHtml, helpHtml, floatText, anchorFor } from './render.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 7 : Date.now() % 100000);

let state = newMatch(seed);
const ui = {
  busy: false, selectedAttacker: null, armedIndex: null,
  justSummoned: null, lunging: null, dealtUids: [], targetUids: [], heroTargetable: false,
};
let screen = 'title'; // title | play | end | help
let matchGen = 0; // bumped on restart so stale async enemy turns bail out

const overlay = document.getElementById('overlay');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function showOverlay(html) {
  // Hide the table's action buttons (End Turn, Help/Sound/Restart) under any
  // overlay sheet; CSS keys off this class.
  document.getElementById('table').classList.toggle('overlay-open', !!html);
  if (!html) { overlay.className = ''; overlay.innerHTML = ''; return; }
  overlay.className = 'show';
  overlay.innerHTML = html;
  const play = document.getElementById('play-btn');
  if (play) play.addEventListener('click', startDuel);
  const again = document.getElementById('again-btn');
  if (again) again.addEventListener('click', () => restart());
  const close = document.getElementById('close-help');
  if (close) close.addEventListener('click', closeHelp);
}

function render() { renderAll(state, ui); }

// Translate rules-engine events into sound and floating numbers.
function playEvents() {
  for (const ev of drainEvents(state)) {
    if (ev.type === 'hero-damage') {
      floatText(anchorFor(ev.side), `-${ev.amount}`, 'dmg');
      sfx.hurt();
      const cap = document.querySelector(`[data-hero="${ev.side}"]`);
      if (cap) { cap.classList.add('shaking'); setTimeout(() => cap.classList.remove('shaking'), 450); }
    } else if (ev.type === 'minion-damage') {
      floatText(anchorFor(ev.side, ev.uid), `-${ev.amount}`, 'dmg');
    } else if (ev.type === 'heal' && ev.amount > 0) {
      floatText(anchorFor(ev.side), `+${ev.amount}`, 'heal');
      sfx.heal();
    } else if (ev.type === 'chain') {
      floatText(anchorFor(ev.side), '✦ CHAIN!', 'chain');
      sfx.chain();
    } else if (ev.type === 'freeze') {
      sfx.freeze();
    } else if (ev.type === 'minion-death') {
      sfx.death();
    } else if (ev.type === 'summon') {
      ui.justSummoned = ev.uid;
    }
  }
}

function afterAction() {
  render();
  playEvents();
  if (state.winner && screen === 'play') {
    screen = 'end';
    const finished = state;
    setTimeout(() => {
      if (state !== finished) return; // restarted meanwhile — no stale sheet
      showOverlay(endHtml(state));
      if (state.winner === 'player') sfx.victory(); else sfx.defeat();
    }, 650);
  }
}

function startDuel() {
  sfx.unlock();
  screen = 'play';
  showOverlay(null);
  sfx.turn();
  render();
}

function restart(newSeed = Date.now() % 100000) {
  matchGen += 1;
  state = newMatch(newSeed);
  ui.busy = false; ui.selectedAttacker = null; ui.armedIndex = null;
  screen = 'play';
  showOverlay(null);
  render();
}

function closeHelp() {
  screen = state.winner ? 'end' : 'play';
  showOverlay(state.winner ? endHtml(state) : null);
  render();
}

function tryPlayHand(index) {
  if (ui.busy || screen !== 'play' || state.winner) return;
  const inst = state.player.hand[index];
  if (!inst) return;
  const card = cardOf(inst);
  if (card.cost > state.player.tide) { sfx.hurt(); return; }
  if (card.target && state.enemy.board.length + (card.target === 'enemy' ? 1 : 0) > 0) {
    ui.armedIndex = ui.armedIndex === index ? null : index;
    ui.selectedAttacker = null;
    render();
    return;
  }
  ui.armedIndex = null;
  const result = playCard(state, 'player', index, null);
  if (result.ok) { if (card.kind === 'spell') sfx.spell(); else sfx.play(); afterAction(); }
}

function tryTarget(target) {
  if (ui.armedIndex != null) {
    const index = ui.armedIndex;
    ui.armedIndex = null;
    const result = playCard(state, 'player', index, target);
    if (result.ok) { sfx.spell(); afterAction(); } else render();
    return true;
  }
  if (ui.selectedAttacker != null) {
    const uid = ui.selectedAttacker;
    ui.selectedAttacker = null;
    ui.lunging = uid;
    const result = attack(state, 'player', uid, target);
    if (result.ok) { sfx.attack(); afterAction(); } else render();
    setTimeout(() => { ui.lunging = null; }, 420);
    return true;
  }
  return false;
}

async function runEnemyTurn() {
  const gen = matchGen;
  ui.busy = true;
  ui.selectedAttacker = null; ui.armedIndex = null;
  endTurn(state); // hands over to Morvain
  render();
  await wait(750);
  for (let step = 0; step < 24 && !state.winner && gen === matchGen; step++) {
    const action = chooseAiAction(state, 'enemy');
    if (action.type === 'end') break;
    if (action.type === 'play') {
      playCard(state, 'enemy', action.index, action.target);
      if (action.card.kind === 'spell') sfx.spell(); else sfx.play();
    } else if (action.type === 'attack') {
      ui.lunging = action.uid;
      attack(state, 'enemy', action.uid, action.target);
      sfx.attack();
    }
    afterAction();
    await wait(780);
    ui.lunging = null;
  }
  if (gen !== matchGen) return; // restarted mid-turn; the new match owns ui
  if (!state.winner) {
    endTurn(state); // back to the player: new Tide, draw a card
    sfx.turn();
    const newest = state.player.hand[state.player.hand.length - 1];
    ui.dealtUids = newest ? [newest.uid] : [];
  }
  ui.busy = false;
  afterAction();
}

document.getElementById('table').addEventListener('click', (event) => {
  sfx.unlock();
  if (screen !== 'play' || ui.busy) return;
  const handEl = event.target.closest('[data-hand]');
  if (handEl) { tryPlayHand(Number(handEl.dataset.hand)); return; }
  const minionEl = event.target.closest('[data-minion]');
  if (minionEl) {
    const [side, uidText] = minionEl.dataset.minion.split(':');
    const uid = Number(uidText);
    if (side === 'enemy') { tryTarget({ type: 'minion', uid }); return; }
    const minion = state.player.board.find((m) => m.uid === uid);
    if (minion && minion.canAttack) {
      ui.selectedAttacker = ui.selectedAttacker === uid ? null : uid;
      ui.armedIndex = null;
      render();
    }
    return;
  }
  const heroEl = event.target.closest('[data-hero="enemy"]');
  if (heroEl) { tryTarget({ type: 'hero' }); return; }
  ui.selectedAttacker = null; ui.armedIndex = null;
  render();
});

document.getElementById('end-turn').addEventListener('click', () => {
  if (screen === 'play' && !ui.busy && !state.winner) runEnemyTurn();
});
document.getElementById('restart-btn').addEventListener('click', () => restart());
document.getElementById('help-btn').addEventListener('click', () => {
  if (screen === 'play') { screen = 'help'; showOverlay(helpHtml()); }
});
document.getElementById('sound-btn').addEventListener('click', (event) => {
  event.target.textContent = sfx.toggleMute() ? 'Sound Off' : 'Sound On';
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'enter' && (screen === 'title' || screen === 'end')) {
    if (screen === 'title') startDuel(); else restart();
    return;
  }
  if (key === 'r' && screen !== 'title') { restart(); return; }
  if (key === 'h') {
    if (screen === 'play') { screen = 'help'; showOverlay(helpHtml()); }
    else if (screen === 'help') closeHelp();
    return;
  }
  if (screen !== 'play' || ui.busy) return;
  // Enter/Space plays the Tab-focused hand card, matching its button role.
  if ((key === 'enter' || key === ' ') && document.activeElement?.dataset?.hand != null) {
    event.preventDefault();
    tryPlayHand(Number(document.activeElement.dataset.hand));
    return;
  }
  if (key >= '1' && key <= '8') tryPlayHand(Number(key) - 1);
  else if (key === 'e' && !state.winner) runEnemyTurn();
  else if (key === 'escape') { ui.selectedAttacker = null; ui.armedIndex = null; render(); }
});

// ---- ambient sea: light rays are CSS, bubbles drift on this canvas ----
function startSea() {
  const canvas = document.getElementById('sea');
  const ctx = canvas.getContext('2d');
  let bubbles = [];
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    bubbles = Array.from({ length: 70 }, (_, i) => ({
      x: (i * 173.3) % canvas.width,
      y: (i * 97.7) % canvas.height,
      r: 1.5 + (i % 5),
      speed: 0.25 + (i % 7) * 0.09,
      wobble: i * 0.7,
    }));
  }
  resize();
  window.addEventListener('resize', resize);
  function frame(t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const b of bubbles) {
      b.y -= b.speed;
      if (b.y < -8) { b.y = canvas.height + 8; }
      const x = b.x + Math.sin(t / 900 + b.wobble) * 9;
      ctx.beginPath();
      ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(170,230,255,.4)';
      ctx.fillStyle = 'rgba(170,230,255,.08)';
      ctx.fill(); ctx.stroke();
    }
    if (!shot) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot scenes (?shot=title|table|win|loss&seed=7) ----
function setHand(side, ids) {
  state[side].hand = ids.map((cardId) => ({ uid: state.nextUid++, cardId }));
}
function place(side, cardId, hp, canAttack) {
  const m = summon(state, side, cardId);
  if (hp != null) m.hp = hp;
  m.canAttack = canAttack;
  m.justSummoned = false;
  return m;
}
function midgameScene() {
  state.turn = 7;
  state.active = 'player';
  Object.assign(state.player, { hp: 18, shield: 2, tide: 7, maxTide: 10, discard: 9 });
  Object.assign(state.enemy, { hp: 14, shield: 0, tide: 6, maxTide: 6, discard: 11 });
  state.player.deck = state.player.deck.slice(0, 17);
  state.enemy.deck = state.enemy.deck.slice(0, 15);
  state.player.board = []; state.enemy.board = [];
  place('player', 'ember-knight', 3, true);
  place('player', 'kraken-pup', 3, true);
  place('player', 'thornback-ray', 2, false);
  place('enemy', 'magma-hound', 2, false);
  place('enemy', 'coral-warden', 5, false);
  place('enemy', 'frost-siren', 1, false);
  place('enemy', 'pearl-guardian', 6, false);
  setHand('player', ['searing-bolt', 'ash-phoenix', 'deep-current', 'kelp-sprout', 'nova-lance']);
  setHand('enemy', ['kraken-pup', 'boiling-surge', 'starfall-archer', 'mending-rain', 'briar-hunter']);
  state.chainCounts = { ember: 1 };
  state.chainFired = {};
  state.stats.playerCards = 11;
  state.log = [
    'Captain Morvain summons Coral Warden (2/5).',
    'EMBER CHAIN! Fire lashes every enemy.',
    'Your turn — 7 Tide. One more Ember card fires the Chain!',
  ];
  drainEvents(state);
}

function boot() {
  startSea();
  if (shot === 'table') {
    midgameScene(); screen = 'play'; render();
  } else if (shot === 'win' || shot === 'loss') {
    midgameScene();
    if (shot === 'win') {
      state.enemy.hp = 0; state.turn = 9; state.stats.playerCards = 14;
      state.winner = 'player';
      log(state, 'Morvain\'s ship breaks apart — the Crown is yours!');
    } else {
      state.player.hp = 0; state.player.shield = 0; state.enemy.hp = 11;
      state.turn = 10; state.stats.playerCards = 13;
      state.winner = 'enemy';
      log(state, 'Your ship slips beneath the waves…');
    }
    screen = 'end'; render(); showOverlay(endHtml(state));
  } else {
    screen = 'title'; render(); showOverlay(titleHtml());
  }
}
boot();
