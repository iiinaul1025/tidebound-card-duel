// Tidebound rules engine. Pure logic, no DOM: the browser UI, the AI and the
// headless self-test all drive the same functions, so what is tested is played.
import { CARD_BY_ID, deckRecipe } from './cards.js';

export const MAX_BOARD = 5;
export const MAX_HAND = 8;
export const START_HP = 30;

// Small deterministic RNG (mulberry32) so ?seed= screenshots are reproducible.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(ids, rng) {
  const deck = [...ids];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function makePlayer(name, title) {
  return {
    name, title, hp: START_HP, maxHp: START_HP, shield: 0,
    tide: 0, maxTide: 0, deck: [], hand: [], board: [], discard: 0, fatigue: 0,
  };
}

export function newMatch(seed = 7) {
  const rng = makeRng(seed);
  const state = {
    rng, seed, turn: 0, active: 'player', winner: null, nextUid: 1,
    chainCounts: {}, chainFired: {}, log: [], events: [],
    stats: { playerCards: 0, enemyCards: 0 },
    player: makePlayer('You', 'Warden of the Shallows'),
    enemy: makePlayer('Captain Morvain', 'Scourge of the Drowned Crown'),
  };
  for (const side of ['player', 'enemy']) {
    state[side].deck = shuffled(deckRecipe(), rng);
    for (let i = 0; i < 5; i++) drawCard(state, side, true);
  }
  log(state, 'The tide rises. Claim the Drowned Crown!');
  beginTurn(state, 'player');
  return state;
}

export const other = (side) => (side === 'player' ? 'enemy' : 'player');
export const cardOf = (inst) => CARD_BY_ID[inst.cardId];

// Log grammar: "You summon…" vs "Captain Morvain summons…".
const verb = (side, third, base) => (side === 'player' ? base : third);
const possessive = (state, side) => (side === 'player' ? 'Your' : `${state[side].name}'s`);

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

function emit(state, ev) { state.events.push(ev); }
export function drainEvents(state) { const e = state.events; state.events = []; return e; }

export function drawCard(state, side, silent = false) {
  const p = state[side];
  if (p.deck.length === 0) {
    p.fatigue += 1;
    damageHero(state, side, p.fatigue, 'Fatigue');
    if (!silent) log(state, `${p.name} ${verb(side, 'draws', 'draw')} from an empty deck — fatigue ${p.fatigue}!`);
    return null;
  }
  const cardId = p.deck.pop();
  if (p.hand.length >= MAX_HAND) {
    p.discard += 1;
    if (!silent) log(state, `${possessive(state, side)} hand is full — a card washes away.`);
    return null;
  }
  const inst = { uid: state.nextUid++, cardId };
  p.hand.push(inst);
  return inst;
}

export function beginTurn(state, side) {
  const p = state[side];
  state.active = side;
  if (side === 'player') state.turn += 1;
  p.maxTide = Math.min(10, p.maxTide + 1);
  p.tide = p.maxTide;
  state.chainCounts = {};
  state.chainFired = {};
  for (const m of p.board) {
    if (m.frozen) { m.frozen = false; m.canAttack = false; }
    else m.canAttack = true;
    m.justSummoned = false;
  }
  if (state.turn > 1 || side === 'enemy') drawCard(state, side);
  checkWinner(state);
}

export function endTurn(state) {
  if (state.winner) return;
  beginTurn(state, other(state.active));
}

export function damageHero(state, side, amount, source = '') {
  const p = state[side];
  if (amount <= 0 || state.winner) return 0;
  const absorbed = Math.min(p.shield, amount);
  p.shield -= absorbed;
  const dealt = amount - absorbed;
  p.hp -= dealt;
  emit(state, { type: 'hero-damage', side, amount, absorbed });
  if (source && dealt > 0) log(state, `${source} hits ${p.name} for ${dealt}.`);
  checkWinner(state);
  return dealt;
}

export function healHero(state, side, amount) {
  const p = state[side];
  const healed = Math.min(p.maxHp - p.hp, amount);
  p.hp += healed;
  emit(state, { type: 'heal', side, amount: healed });
  return healed;
}

function damageMinion(state, side, minion, amount, source = '') {
  minion.hp -= amount;
  emit(state, { type: 'minion-damage', side, uid: minion.uid, amount });
  if (minion.hp <= 0) {
    const p = state[side];
    p.board = p.board.filter((m) => m.uid !== minion.uid);
    p.discard += 1;
    log(state, `${cardOf(minion).name} sinks${source ? ` to ${source}` : ''}.`);
    emit(state, { type: 'minion-death', side, uid: minion.uid });
  }
}

export function summon(state, side, cardId) {
  const p = state[side];
  if (p.board.length >= MAX_BOARD) return null;
  const card = CARD_BY_ID[cardId];
  const minion = {
    uid: state.nextUid++, cardId, atk: card.atk, hp: card.hp, maxHp: card.hp,
    keywords: [...(card.keywords || [])], frozen: false,
    canAttack: (card.keywords || []).includes('Charge'), justSummoned: true,
  };
  p.board.push(minion);
  emit(state, { type: 'summon', side, uid: minion.uid });
  return minion;
}

export function canPlay(state, side, handIndex) {
  if (state.winner || state.active !== side) return false;
  const inst = state[side].hand[handIndex];
  if (!inst) return false;
  const card = cardOf(inst);
  if (card.cost > state[side].tide) return false;
  if (card.kind === 'minion' && state[side].board.length >= MAX_BOARD) return false;
  if (card.target === 'enemy-minion' && state[other(side)].board.length === 0) return false;
  return true;
}

// target: { type:'hero' } | { type:'minion', uid } — always on the opposing side.
export function playCard(state, side, handIndex, target = null) {
  if (!canPlay(state, side, handIndex)) return { ok: false, reason: 'cannot play' };
  const p = state[side];
  const foe = other(side);
  const [inst] = p.hand.splice(handIndex, 1);
  const card = cardOf(inst);
  p.tide -= card.cost;
  p.discard += 1;
  state.stats[side === 'player' ? 'playerCards' : 'enemyCards'] += 1;
  emit(state, { type: 'play', side, cardId: card.id });

  if (card.kind === 'minion') {
    summon(state, side, card.id);
    log(state, `${p.name} ${verb(side, 'summons', 'summon')} ${card.name} (${card.atk}/${card.hp}).`);
  } else {
    resolveSpell(state, side, card, target);
  }
  applyChain(state, side, card.faction);
  checkWinner(state);
  return { ok: true, card };
}

function resolveSpell(state, side, card, target) {
  const foe = other(side);
  const p = state[side];
  log(state, `${p.name} ${verb(side, 'casts', 'cast')} ${card.name}.`);
  switch (card.effect) {
    case 'damage': {
      const minion = target?.type === 'minion'
        ? state[foe].board.find((m) => m.uid === target.uid) : null;
      if (minion) damageMinion(state, foe, minion, card.amount, card.name);
      else damageHero(state, foe, card.amount, card.name);
      break;
    }
    case 'aoe':
      for (const m of [...state[foe].board]) damageMinion(state, foe, m, card.amount, card.name);
      break;
    case 'draw':
      for (let i = 0; i < card.amount; i++) drawCard(state, side);
      break;
    case 'heal':
      log(state, `${p.name} ${verb(side, 'restores', 'restore')} ${healHero(state, side, card.amount)} Health.`);
      break;
    case 'shield-draw':
      p.shield += card.amount;
      drawCard(state, side);
      log(state, `${p.name} ${verb(side, 'gains', 'gain')} ${card.amount} Shield and ${verb(side, 'draws', 'draw')}.`);
      break;
    case 'freeze': {
      const minion = target?.type === 'minion'
        ? state[foe].board.find((m) => m.uid === target.uid)
        : state[foe].board[0];
      if (minion) {
        minion.frozen = true;
        minion.canAttack = false;
        log(state, `${cardOf(minion).name} is frozen solid.`);
        emit(state, { type: 'freeze', side: foe, uid: minion.uid });
      }
      break;
    }
    case 'buff-all':
      for (const m of p.board) { m.atk += card.atk; m.hp += card.hp; m.maxHp += card.hp; }
      log(state, `${possessive(state, side)} minions bloom +${card.atk}/+${card.hp}.`);
      break;
    default:
      break;
  }
}

// Second card of the same faction in one turn fires that faction's Chain.
function applyChain(state, side, faction) {
  state.chainCounts[faction] = (state.chainCounts[faction] || 0) + 1;
  if (state.chainCounts[faction] !== 2 || state.chainFired[faction]) return;
  state.chainFired[faction] = true;
  const foe = other(side);
  const p = state[side];
  emit(state, { type: 'chain', side, faction });
  if (faction === 'ember') {
    log(state, 'EMBER CHAIN! Fire lashes every enemy.');
    for (const m of [...state[foe].board]) damageMinion(state, foe, m, 1, 'Ember Chain');
    damageHero(state, foe, 1, 'Ember Chain');
  } else if (faction === 'tide') {
    log(state, 'TIDE CHAIN! The current brings a card.');
    drawCard(state, side);
  } else if (faction === 'thorn') {
    log(state, `THORN CHAIN! ${possessive(state, side)} minions grow +0/+2.`);
    for (const m of p.board) { m.hp += 2; m.maxHp += 2; }
  } else if (faction === 'star') {
    log(state, `STAR CHAIN! Starlight shields ${side === 'player' ? 'you' : 'Morvain'} (+2).`);
    p.shield += 2;
  }
}

export function legalAttackTargets(state, side) {
  const foe = state[other(side)];
  const guards = foe.board.filter((m) => m.keywords.includes('Guard'));
  if (guards.length > 0) return guards.map((m) => ({ type: 'minion', uid: m.uid }));
  return [
    { type: 'hero' },
    ...foe.board.map((m) => ({ type: 'minion', uid: m.uid })),
  ];
}

export function attack(state, side, attackerUid, target) {
  if (state.winner || state.active !== side) return { ok: false };
  const foe = other(side);
  const attacker = state[side].board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.canAttack || attacker.atk <= 0) return { ok: false };
  const legal = legalAttackTargets(state, side);
  const allowed = legal.some((t) => t.type === target.type && t.uid === target.uid);
  if (!allowed) return { ok: false, reason: 'Guard blocks that target' };

  attacker.canAttack = false;
  emit(state, { type: 'attack', side, uid: attackerUid, target });
  const name = cardOf(attacker).name;
  let dealt = 0;
  if (target.type === 'hero') {
    dealt = attacker.atk;
    log(state, `${name} strikes ${state[foe].name} for ${attacker.atk}!`);
    damageHero(state, foe, attacker.atk);
  } else {
    const defender = state[foe].board.find((m) => m.uid === target.uid);
    if (!defender) return { ok: false };
    dealt = attacker.atk;
    log(state, `${name} crashes into ${cardOf(defender).name}.`);
    damageMinion(state, foe, defender, attacker.atk, name);
    if (defender.keywords.includes('Frostbite')) attacker.frozen = true;
    damageMinion(state, side, attacker, defender.atk, cardOf(defender).name);
  }
  if (attacker.keywords.includes('Frostbite') && target.type === 'minion') {
    const defender = state[foe].board.find((m) => m.uid === target.uid);
    if (defender) { defender.frozen = true; defender.canAttack = false; }
  }
  if (attacker.keywords.includes('Lifesteal') && dealt > 0) {
    const healed = healHero(state, side, dealt);
    if (healed > 0) log(state, `${name} drains ${healed} Health back.`);
  }
  checkWinner(state);
  return { ok: true };
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.enemy.hp <= 0 && state.player.hp > 0) state.winner = 'player';
  else if (state.player.hp <= 0 && state.enemy.hp > 0) state.winner = 'enemy';
  else if (state.player.hp <= 0 && state.enemy.hp <= 0) state.winner = 'enemy';
  if (state.winner) {
    log(state, state.winner === 'player'
      ? 'Morvain\'s ship breaks apart — the Crown is yours!'
      : 'Your ship slips beneath the waves…');
    emit(state, { type: 'game-over', winner: state.winner });
  }
  return state.winner;
}
