// Captain Morvain's brain: a readable, greedy-but-fair opponent.
// He announces an Intent every turn so the player can plan a counter —
// the forecast is computed from the same greedy plan he then executes.
import { CARD_BY_ID } from './cards.js';
import { canPlay, legalAttackTargets, other } from './state.js';

function bestSpellTarget(state, side, card) {
  const foe = state[other(side)];
  if (card.target === 'enemy-minion') {
    const sorted = [...foe.board].sort((a, b) => b.atk - a.atk);
    return sorted[0] ? { type: 'minion', uid: sorted[0].uid } : null;
  }
  if (card.target !== 'enemy') return null;
  if (foe.hp + foe.shield <= card.amount) return { type: 'hero' };
  // Prefer killing the scariest minion the spell can actually finish.
  const killable = foe.board
    .filter((m) => m.hp <= card.amount)
    .sort((a, b) => b.atk - a.atk)[0];
  if (killable && killable.atk >= 3) return { type: 'minion', uid: killable.uid };
  return { type: 'hero' };
}

function cardScore(state, side, card) {
  const foe = state[other(side)];
  const me = state[side];
  if (card.kind === 'minion') {
    let s = card.atk * 1.1 + card.hp + card.cost * 0.4;
    if (card.keywords.includes('Guard')) s += 1.2;
    if (card.keywords.includes('Charge')) s += 1;
    return s;
  }
  switch (card.effect) {
    case 'damage': return foe.hp <= card.amount ? 99 : card.amount * 1.3;
    case 'aoe': return foe.board.length * 2.2;
    case 'draw': return 3.4;
    case 'heal': return me.hp <= 14 ? 5 : 0.6;
    case 'shield-draw': return me.hp <= 16 ? 5.5 : 2.6;
    case 'freeze': return foe.board.some((m) => m.atk >= 4) ? 4 : 1.2;
    case 'buff-all': return me.board.length * 1.8;
    default: return 1;
  }
}

// One decision at a time so the UI can animate each step of Morvain's turn.
export function chooseAiAction(state, side = 'enemy') {
  if (state.winner) return { type: 'end' };
  const me = state[side];

  // 1) Play the best affordable card, favouring a second same-faction card
  //    because Morvain loves triggering his own Chains.
  let best = null;
  me.hand.forEach((inst, index) => {
    if (!canPlay(state, side, index)) return;
    const card = CARD_BY_ID[inst.cardId];
    let score = cardScore(state, side, card);
    if ((state.chainCounts[card.faction] || 0) === 1) score += 2.5;
    if (!best || score > best.score) best = { index, card, score };
  });
  if (best && best.score > 0.8) {
    return {
      type: 'play', index: best.index, card: best.card,
      target: bestSpellTarget(state, side, best.card),
    };
  }

  // 2) Attack: take lethal, trade up into big threats, otherwise go face.
  const ready = me.board.filter((m) => m.canAttack && m.atk > 0)
    .sort((a, b) => b.atk - a.atk);
  const targets = legalAttackTargets(state, side);
  const foe = state[other(side)];
  for (const attacker of ready) {
    const heroOpen = targets.some((t) => t.type === 'hero');
    if (heroOpen && foe.hp + foe.shield <= attacker.atk) {
      return { type: 'attack', uid: attacker.uid, target: { type: 'hero' } };
    }
    const goodTrade = targets
      .filter((t) => t.type === 'minion')
      .map((t) => foe.board.find((m) => m.uid === t.uid))
      .filter((m) => m && m.hp <= attacker.atk && m.atk >= 4 && attacker.hp > m.atk)
      .sort((a, b) => b.atk - a.atk)[0];
    if (goodTrade) {
      return { type: 'attack', uid: attacker.uid, target: { type: 'minion', uid: goodTrade.uid } };
    }
    if (heroOpen) return { type: 'attack', uid: attacker.uid, target: { type: 'hero' } };
    const guard = targets.find((t) => t.type === 'minion');
    if (guard) return { type: 'attack', uid: attacker.uid, target: guard };
  }
  return { type: 'end' };
}

// Human-readable forecast shown above Morvain's hand during the player's turn.
export function intentText(state) {
  const me = state.enemy;
  const nextTide = Math.min(10, me.maxTide + 1);
  const affordable = me.hand
    .map((inst) => CARD_BY_ID[inst.cardId])
    .filter((c) => c.cost <= nextTide)
    .sort((a, b) => cardScore(state, 'enemy', b) - cardScore(state, 'enemy', a));
  const parts = [];
  const top = affordable[0];
  if (top) {
    parts.push(top.kind === 'minion' ? `summon ${top.name}` : `cast ${top.name}`);
    const chainMate = affordable.find(
      (c) => c !== top && c.faction === top.faction && c.cost + top.cost <= nextTide,
    );
    if (chainMate) parts.push(`chain ${chainMate.name}`);
  }
  const boardAtk = me.board.reduce((sum, m) => sum + m.atk, 0);
  const playerGuards = state.player.board.some((m) => m.keywords.includes('Guard'));
  if (boardAtk > 0) {
    parts.push(playerGuards ? `crash into your Guard (${boardAtk} dmg)` : `strike face for ${boardAtk}`);
  }
  if (parts.length === 0) parts.push('gather the tide');
  return `Intent: ${parts.join(' + ')}`;
}
