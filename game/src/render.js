// Rendering: builds the whole table from state on every change.
// Clicks are reported through data attributes; main.js owns the wiring.
import { FACTIONS, RARITY } from './cards.js';
import { cardOf, legalAttackTargets, MAX_BOARD } from './state.js';
import { intentText } from './ai.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Inline SVG faction sigils — shape plus colour, never colour alone.
export function factionIcon(faction, size = 20) {
  const color = FACTIONS[faction].color;
  const paths = {
    ember: '<path d="M12 2 C15 7 19 9 19 14 a7 7 0 1 1 -14 0 C5 9 9 7 12 2 Z" fill="' + color + '"/><path d="M12 10 c1.6 2.2 3 3.2 3 5.4 a3 3 0 1 1 -6 0 C9 13.2 10.4 12.2 12 10Z" fill="#ffe08a"/>',
    tide: '<path d="M12 2 C12 2 5 10.5 5 15 a7 7 0 0 0 14 0 C19 10.5 12 2 12 2Z" fill="' + color + '"/><path d="M8.6 15.4 a3.6 3.6 0 0 0 3.4 3.8" stroke="#e6fbff" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    thorn: '<path d="M20 4 C11 4 4.5 9 4 18.5 C13 19 19.5 13.5 20 4Z" fill="' + color + '"/><path d="M5.5 18.5 C9 13 13 9 18 6" stroke="#eafff0" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    star: '<path d="M12 2.5 l2.8 6.2 6.7.7 -5 4.5 1.4 6.6 -5.9 -3.4 -5.9 3.4 1.4 -6.6 -5 -4.5 6.7 -.7Z" fill="' + color + '" stroke="#fff3c4" stroke-width=".8"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${paths[faction]}</svg>`;
}

function portrait(side) {
  if (side === 'enemy') {
    return `<svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="26" r="15" fill="#e8c39a"/>
      <path d="M12 22 Q32 4 52 22 L56 26 Q32 16 8 26Z" fill="#1c1c28"/>
      <rect x="24" y="6" width="16" height="12" rx="3" fill="#23232f"/>
      <circle cx="32" cy="12" r="4" fill="#ffc93c"/>
      <path d="M20 38 Q32 58 44 38 Q40 50 32 52 Q24 50 20 38Z" fill="#3a3a48"/>
      <circle cx="26" cy="26" r="2.4" fill="#20140a"/><circle cx="38" cy="26" r="2.4" fill="#20140a"/>
      <path d="M14 64 Q18 46 32 46 Q46 46 50 64Z" fill="#5b1f3d"/></svg>`;
  }
  return `<svg viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="26" r="15" fill="#f2cf9f"/>
    <path d="M14 24 Q16 8 32 8 Q48 8 50 24 Q42 15 32 15 Q22 15 14 24Z" fill="#7a4a16"/>
    <path d="M22 12 l3-7 4 6 3-8 3 8 4-6 3 7 Q32 16 22 12Z" fill="#ffc93c"/>
    <circle cx="26" cy="27" r="2.4" fill="#20140a"/><circle cx="38" cy="27" r="2.4" fill="#20140a"/>
    <path d="M26 35 Q32 39 38 35" stroke="#8a4b16" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M14 64 Q18 46 32 46 Q46 46 50 64Z" fill="#0e6e7e"/></svg>`;
}

function vitals(p) {
  const shield = p.shield > 0 ? `<span class="vital shield">🛡 ${p.shield}<small>SHIELD</small></span>` : '';
  return `<div class="vitals">
    <span class="vital hp">♥ ${Math.max(0, p.hp)}<small>HP</small></span>${shield}
    <span class="vital tide">◆ ${p.tide}/${p.maxTide}<small>TIDE</small></span></div>`;
}

function piles(p) {
  return `<div class="piles">
    <div class="pile"><b>${p.deck.length}</b><span>Deck</span></div>
    <div class="pile"><b>${p.discard}</b><span>Discard</span></div></div>`;
}

function captainHtml(state, side, ui) {
  const p = state[side];
  const targetable = side === 'enemy' && ui.heroTargetable;
  return `<div class="captain ${targetable ? 'targetable' : ''}" data-hero="${side}">
    <div class="portrait ${side}">${portrait(side)}</div>
    <div><h2>${esc(p.name)}</h2><div class="title">${esc(p.title)}</div>${vitals(p)}</div></div>`;
}

function miniCard(inst) {
  const c = cardOf(inst);
  const f = FACTIONS[c.faction];
  const stats = c.kind === 'minion'
    ? `<div class="mc-stats"><span class="a">⚔ ${c.atk}</span> · <span class="h">♥ ${c.hp}</span></div>`
    : `<div class="mc-stats" style="font-size:11.5px">${esc(c.text)}</div>`;
  return `<div class="mini-card" style="--rarity:${RARITY[c.rarity]};--glow:${f.glow}" title="${esc(c.name)} — ${esc(c.text)}">
    <div class="mc-cost">${c.cost}</div><div class="mc-name">${esc(c.name)}</div>
    <div class="mc-faction" style="color:${f.deep}">${factionIcon(c.faction, 15)}${f.name}</div>${stats}</div>`;
}

function minionHtml(state, side, m, ui) {
  const c = cardOf(m);
  const f = FACTIONS[c.faction];
  const classes = ['minion'];
  if (side === 'player' && m.canAttack && !ui.busy && !state.winner) classes.push('ready');
  // Spent = on the active side but unable to attack (just summoned or already
  // attacked). Shown by desaturating/tilting the card plus a Zzz tag — the
  // attack/health badges themselves always keep their orange/red colours.
  const spent = state.active === side && !m.canAttack && !state.winner;
  if (spent) classes.push('spent');
  if (ui.selectedAttacker === m.uid) classes.push('selected');
  if (side === 'enemy' && ui.targetUids?.includes(m.uid)) classes.push('targetable');
  if (m.frozen) classes.push('frozen');
  if (ui.justSummoned === m.uid) classes.push('summoned');
  if (ui.lunging === m.uid) classes.push('lunging');
  return `<div class="${classes.join(' ')}" data-minion="${side}:${m.uid}"
      style="--rarity:${RARITY[c.rarity]};--glow:${f.glow};--fdeep:${f.deep}"
      title="${esc(c.name)} — ${esc(c.text || 'A loyal creature of the deep.')}">
    <div class="m-art">${factionIcon(c.faction, 38)}</div>
    <div class="m-name">${esc(c.name)}</div>
    <div class="m-kw">${esc(m.keywords.join(' · '))}</div>
    ${spent ? '<div class="zzz" aria-label="cannot attack yet">Zzz</div>' : ''}
    <div class="badge atk" aria-label="attack ${m.atk}">${m.atk}</div>
    <div class="badge hp ${m.hp < m.maxHp ? 'hurt' : ''}" aria-label="health ${m.hp} of ${m.maxHp}">${m.hp}</div></div>`;
}

function boardHtml(state, side, ui) {
  const p = state[side];
  const label = side === 'enemy' ? 'Morvain\'s crew' : 'Your crew';
  if (p.board.length === 0) {
    return `<span class="row-label">${label} · 0/${MAX_BOARD}</span><div class="board-empty">— empty waters —</div>`;
  }
  return `<span class="row-label">${label} · ${p.board.length}/${MAX_BOARD}</span>`
    + p.board.map((m) => minionHtml(state, side, m, ui)).join('');
}

function handCardHtml(state, inst, index, ui) {
  const c = cardOf(inst);
  const f = FACTIONS[c.faction];
  const playable = !ui.busy && !state.winner && c.cost <= state.player.tide
    && (c.kind !== 'minion' || state.player.board.length < MAX_BOARD);
  const n = state.player.hand.length;
  const tilt = (index - (n - 1) / 2) * 2.1;
  const lift = Math.abs(index - (n - 1) / 2) * 3;
  // Fan overlap only kicks in past five cards, so a normal hand never hides a
  // neighbour's cost gem or attack/health badges; bigger hands overlap just
  // enough to stay inside the ~760px hand zone.
  const sideMargin = Math.min(1, Math.floor((760 - 146 * n) / (2 * n)));
  const classes = ['hand-card'];
  if (playable) classes.push('playable'); else classes.push('unaffordable');
  if (ui.armedIndex === index) classes.push('armed');
  if (ui.dealtUids?.includes(inst.uid)) classes.push('dealt');
  const badges = c.kind === 'minion'
    ? `<div class="badge atk" aria-label="attack ${c.atk}">${c.atk}</div><div class="badge hp" aria-label="health ${c.hp}">${c.hp}</div>` : '';
  // Big attack/health line in the text box, readable even when a large hand
  // fans over the corner badges.
  const stats = c.kind === 'minion'
    ? `<div class="h-stats"><span class="a">⚔ ${c.atk}</span><span class="h">♥ ${c.hp}</span></div>` : '';
  return `<div class="${classes.join(' ')}" data-hand="${index}" role="button" tabindex="0"
      aria-label="Play ${esc(c.name)}, cost ${c.cost}${c.kind === 'minion' ? `, attack ${c.atk}, health ${c.hp}` : ''}"
      style="--rarity:${RARITY[c.rarity]};--glow:${f.glow};--fdeep:${f.deep}; margin: 0 ${sideMargin}px;
             transform: rotate(${tilt}deg) translateY(${lift}px); z-index:${index + 1}">
    <div class="cost-gem">${c.cost}</div><div class="key-num">${index + 1}</div>
    <div class="h-name">${esc(c.name)}</div>
    <div class="h-art">${factionIcon(c.faction, 42)}</div>
    <div class="h-faction" style="color:${f.deep}">${factionIcon(c.faction, 16)} ${f.name} ${c.kind}</div>
    ${stats}<div class="h-text">${esc(c.text)}</div>${badges}</div>`;
}

function chainHtml(state) {
  const counts = state.chainCounts;
  const active = Object.entries(counts).filter(([, n]) => n > 0);
  if (state.active !== 'player' || active.length === 0) {
    return '<b>Chain:</b> play 2 cards of one faction in a turn for a bonus';
  }
  const parts = active.map(([faction, n]) => {
    const f = FACTIONS[faction];
    const stateText = state.chainFired[faction] ? 'FIRED ✓' : `${n}/2`;
    return `<span style="color:${f.color}">${f.name} ${stateText}</span>`;
  });
  return `<b>Chain</b> ${parts.join(' · ')}`;
}

export function renderAll(state, ui) {
  // Which enemy targets glow right now (attack selection or armed spell)?
  ui.targetUids = [];
  ui.heroTargetable = false;
  if (ui.selectedAttacker) {
    for (const t of legalAttackTargets(state, 'player')) {
      if (t.type === 'hero') ui.heroTargetable = true; else ui.targetUids.push(t.uid);
    }
  } else if (ui.armedIndex != null) {
    const card = cardOf(state.player.hand[ui.armedIndex]);
    ui.targetUids = state.enemy.board.map((m) => m.uid);
    ui.heroTargetable = card.target === 'enemy';
  }

  $('enemy-bar').innerHTML = captainHtml(state, 'enemy', ui)
    + `<div id="enemy-hand">${state.enemy.hand.map(miniCard).join('')}</div>`
    + piles(state.enemy);
  $('intent-bar').innerHTML = state.winner
    ? (state.winner === 'player' ? '⚓ Morvain\'s colours come down.' : '🌊 The sea keeps its crown…')
    : `⚠ <b>${esc(intentText(state))}</b> — plan your counter`;
  $('enemy-board').innerHTML = boardHtml(state, 'enemy', ui);
  $('player-board').innerHTML = boardHtml(state, 'player', ui);
  $('log').innerHTML = state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  $('turn-badge').innerHTML = `<span>TURN</span><b>${Math.max(1, state.turn)}</b>`;
  $('chain-badge').innerHTML = chainHtml(state);
  const endBtn = $('end-turn');
  endBtn.disabled = ui.busy || !!state.winner || state.active !== 'player';
  endBtn.innerHTML = ui.busy ? 'Morvain acts…' : 'End Turn&nbsp;<kbd>E</kbd>';
  $('player-bar').innerHTML = captainHtml(state, 'player', ui) + piles(state.player);
  $('hand').innerHTML = state.player.hand
    .map((inst, i) => handCardHtml(state, inst, i, ui)).join('')
    || '<div class="board-empty">No cards in hand</div>';
}

// Floating damage / heal numbers anchored over a board element.
export function floatText(anchorEl, text, kind = 'dmg') {
  const layer = $('fx-layer');
  const table = $('table');
  if (!layer || !anchorEl) return;
  const a = anchorEl.getBoundingClientRect();
  const t = table.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-num ${kind}`;
  el.textContent = text;
  el.style.left = `${a.left - t.left + a.width / 2}px`;
  el.style.top = `${a.top - t.top + a.height / 2}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

export function anchorFor(side, uid) {
  if (uid != null) return document.querySelector(`[data-minion="${side}:${uid}"]`);
  return document.querySelector(`[data-hero="${side}"] .portrait`);
}

function legendHtml() {
  return `<div class="legend">${Object.entries(FACTIONS).map(([key, f]) =>
    `<span style="--fc:${f.color}">${factionIcon(key, 20)}${f.name}</span>`).join('')}</div>
    <p style="color:var(--dim);font-size:14.5px">Chain two of a faction in one turn:
    Ember burns all enemies · Tide draws · Thorn grows your crew · Star shields you.</p>`;
}

export function titleHtml() {
  return `<div class="sheet">
    <div class="crown">👑</div>
    <h1 class="game-title">TIDEBOUND</h1>
    <p class="subtitle">— Duel of the Drowned Crown —</p>
    <div class="howto">
      <div><b>⚔ Duel Morvain</b>Reduce Captain Morvain from 30 HP to zero before he sinks you. His hand and Intent are face-up — out-read him.</div>
      <div><b>◆ Spend the Tide</b>Your Tide grows by 1 each turn (max 10). Click a glowing card to play it, click a ready minion then a target to attack.</div>
      <div><b>✦ Forge Chains</b>Two cards of one faction in a turn trigger a Chain bonus. Guard minions must be attacked first.</div>
    </div>
    ${legendHtml()}
    <button class="big-btn" id="play-btn" type="button">⚓ Set Sail — Play</button>
    <p class="press-enter">or press <b>Enter</b> · keys 1–8 play cards · E ends turn · H help</p>
  </div>`;
}

export function endHtml(state) {
  const won = state.winner === 'player';
  return `<div class="sheet dim">
    <div class="crown">${won ? '👑' : '🌊'}</div>
    <h1 class="end-title ${won ? 'win' : 'lose'}">${won ? 'VICTORY' : 'DEFEAT'}</h1>
    <p class="end-line">${won
      ? 'Morvain\'s ship breaks apart. The Drowned Crown rises into your hands!'
      : 'Your ship slips beneath the waves. Morvain keeps the Crown — this time.'}</p>
    <div class="stats">
      <div><b>${state.turn}</b><span>Turns</span></div>
      <div><b>${Math.max(0, state.player.hp)} HP</b><span>Your Health</span></div>
      <div><b>${state.stats.playerCards}</b><span>Cards Played</span></div>
      <div><b>${Math.max(0, state.enemy.hp)} HP</b><span>Morvain Left</span></div>
    </div>
    <button class="big-btn" id="again-btn" type="button">${won ? '⚓ Play Again' : '⚓ Try Again'}</button>
    <p class="press-enter">or press <b>Enter</b> / <b>R</b> for a fresh duel</p>
  </div>`;
}

export function helpHtml() {
  return `<div class="sheet dim">
    <h1 class="game-title" style="font-size:44px">Captain's Handbook</h1>
    <ul class="help-body">
      <li><b>Goal:</b> bring Captain Morvain to 0 HP. His hand and next-turn <b>Intent</b> are always visible — plan around them.</li>
      <li><b>Tide ◆</b> is your energy: +1 maximum each turn up to 10, refilled every turn. You draw 1 card per turn (hand limit 8, board limit 5).</li>
      <li><b>Play cards:</b> click a glowing hand card (or press its number key 1–8). Targeted spells then ask you to click an enemy.</li>
      <li><b>Attack:</b> click a green-glowing minion, then click a red target. <b>Guard</b> minions must be attacked first. Minions wait a turn unless they have <b>Charge</b>.</li>
      <li><b>Keywords:</b> Guard taunts · Charge attacks at once · Lifesteal heals you for damage dealt · Frostbite freezes what it wounds.</li>
      <li><b>Chains:</b> the 2nd card of a faction in one turn fires its bonus — Ember 1 to all enemies, Tide draw 1, Thorn crew +0/+2, Star +2 Shield.</li>
      <li><b>Fatigue:</b> drawing from an empty deck hurts more every time. Finish the duel before the sea runs dry!</li>
      <li><b>Keys:</b> 1–8 play · E end turn · H help · R restart · Enter start.</li>
    </ul>
    <button class="big-btn" id="close-help" type="button">Back to the Duel</button>
  </div>`;
}
