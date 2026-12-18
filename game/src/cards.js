// Tidebound card pool: four drowned factions, original minions and spells.
// Every card is plain data so the rules engine and the renderer share one truth.

export const FACTIONS = {
  ember: { name: 'Ember', color: '#ff6a2b', deep: '#7a1e05', glow: 'rgba(255,106,43,.55)', chain: 'Chain: 1 damage to all enemies' },
  tide: { name: 'Tide', color: '#22c3d6', deep: '#074b63', glow: 'rgba(34,195,214,.55)', chain: 'Chain: draw a card' },
  thorn: { name: 'Thorn', color: '#3fd97a', deep: '#0c4d26', glow: 'rgba(63,217,122,.5)', chain: 'Chain: your minions +0/+2' },
  star: { name: 'Star', color: '#ffc93c', deep: '#6e4a00', glow: 'rgba(255,201,60,.55)', chain: 'Chain: gain 2 Shield' },
};

export const RARITY = {
  common: '#b8c4cc',
  rare: '#4db2ff',
  epic: '#c77dff',
  legendary: '#ffb02e',
};

// kind: 'minion' | 'spell'. Spell effect kinds are resolved in state.js.
// target: 'enemy' means the player picks an enemy minion or the enemy captain.
const C = (id, name, faction, cost, rarity, kind, text, extra = {}) =>
  ({ id, name, faction, cost, rarity, kind, text, ...extra });

export const CARDS = [
  // ---- Ember: fire, rush and burn ----
  C('cinder-imp', 'Cinder Imp', 'ember', 1, 'common', 'minion', 'Charge', { atk: 2, hp: 1, keywords: ['Charge'] }),
  C('magma-hound', 'Magma Hound', 'ember', 3, 'common', 'minion', 'Charge', { atk: 3, hp: 2, keywords: ['Charge'] }),
  C('ember-knight', 'Ember Knight', 'ember', 4, 'rare', 'minion', 'Guard', { atk: 3, hp: 5, keywords: ['Guard'] }),
  C('pyre-leviathan', 'Pyre Leviathan', 'ember', 8, 'legendary', 'minion', 'Charge', { atk: 8, hp: 7, keywords: ['Charge'] }),
  C('searing-bolt', 'Searing Bolt', 'ember', 2, 'common', 'spell', 'Deal 3 damage', { effect: 'damage', amount: 3, target: 'enemy' }),
  C('boiling-surge', 'Boiling Surge', 'ember', 5, 'epic', 'spell', 'Deal 2 to all enemy minions', { effect: 'aoe', amount: 2 }),
  C('ash-phoenix', 'Ash Phoenix', 'ember', 6, 'epic', 'minion', 'Lifesteal', { atk: 5, hp: 5, keywords: ['Lifesteal'] }),

  // ---- Tide: frost, draw and control ----
  C('kraken-pup', 'Kraken Pup', 'tide', 2, 'common', 'minion', 'Frostbite', { atk: 2, hp: 3, keywords: ['Frostbite'] }),
  C('frost-siren', 'Frost Siren', 'tide', 3, 'rare', 'minion', 'Frostbite', { atk: 3, hp: 3, keywords: ['Frostbite'] }),
  C('abyss-turtle', 'Abyss Turtle', 'tide', 5, 'rare', 'minion', 'Guard', { atk: 2, hp: 9, keywords: ['Guard'] }),
  C('tide-sovereign', 'Tide Sovereign', 'tide', 9, 'legendary', 'minion', 'Guard · Frostbite', { atk: 7, hp: 10, keywords: ['Guard', 'Frostbite'] }),
  C('glacial-prison', 'Glacial Prison', 'tide', 1, 'common', 'spell', 'Freeze an enemy minion', { effect: 'freeze', target: 'enemy-minion' }),
  C('deep-current', 'Deep Current', 'tide', 3, 'common', 'spell', 'Draw 2 cards', { effect: 'draw', amount: 2 }),
  C('riptide-lancer', 'Riptide Lancer', 'tide', 4, 'common', 'minion', 'Charge', { atk: 4, hp: 3, keywords: ['Charge'] }),

  // ---- Thorn: growth, guard and healing ----
  C('kelp-sprout', 'Kelp Sprout', 'thorn', 1, 'common', 'minion', '', { atk: 1, hp: 3, keywords: [] }),
  C('coral-warden', 'Coral Warden', 'thorn', 3, 'common', 'minion', 'Guard', { atk: 2, hp: 5, keywords: ['Guard'] }),
  C('thornback-ray', 'Thornback Ray', 'thorn', 4, 'rare', 'minion', 'Lifesteal', { atk: 4, hp: 4, keywords: ['Lifesteal'] }),
  C('elder-mangrove', 'Elder Mangrove', 'thorn', 7, 'epic', 'minion', 'Guard · Lifesteal', { atk: 5, hp: 9, keywords: ['Guard', 'Lifesteal'] }),
  C('mending-rain', 'Mending Rain', 'thorn', 2, 'common', 'spell', 'Restore 6 Health', { effect: 'heal', amount: 6 }),
  C('wild-bloom', 'Wild Bloom', 'thorn', 4, 'rare', 'spell', 'Your minions +1/+2', { effect: 'buff-all', atk: 1, hp: 2 }),
  C('briar-hunter', 'Briar Hunter', 'thorn', 5, 'common', 'minion', 'Charge', { atk: 5, hp: 4, keywords: ['Charge'] }),

  // ---- Star: shield, light and finishers ----
  C('lantern-fish', 'Lantern Fish', 'star', 2, 'common', 'minion', 'Lifesteal', { atk: 2, hp: 2, keywords: ['Lifesteal'] }),
  C('starfall-archer', 'Starfall Archer', 'star', 4, 'rare', 'minion', '', { atk: 5, hp: 3, keywords: [] }),
  C('aegis-serpent', 'Aegis Serpent', 'star', 6, 'epic', 'minion', 'Guard', { atk: 4, hp: 8, keywords: ['Guard'] }),
  C('crown-of-stars', 'Crown of Stars', 'star', 7, 'legendary', 'spell', 'Gain 8 Shield, draw 1', { effect: 'shield-draw', amount: 8 }),
  C('nova-lance', 'Nova Lance', 'star', 4, 'rare', 'spell', 'Deal 5 damage', { effect: 'damage', amount: 5, target: 'enemy' }),
  C('pearl-guardian', 'Pearl Guardian', 'star', 3, 'common', 'minion', 'Guard', { atk: 1, hp: 6, keywords: ['Guard'] }),
  C('comet-dancer', 'Comet Dancer', 'star', 5, 'epic', 'minion', 'Charge · Lifesteal', { atk: 4, hp: 5, keywords: ['Charge', 'Lifesteal'] }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// A 30-card deck: two copies of the staples, one of the legends, mixed factions
// so Chain decisions (play two of one faction in a turn) stay interesting.
export function deckRecipe() {
  const two = [
    'cinder-imp', 'magma-hound', 'searing-bolt', 'kraken-pup', 'deep-current',
    'kelp-sprout', 'coral-warden', 'mending-rain', 'lantern-fish', 'pearl-guardian',
  ];
  const one = [
    'ember-knight', 'ash-phoenix', 'boiling-surge', 'frost-siren', 'abyss-turtle',
    'riptide-lancer', 'glacial-prison', 'thornback-ray', 'wild-bloom', 'briar-hunter',
    'starfall-archer', 'nova-lance', 'aegis-serpent', 'comet-dancer',
    'pyre-leviathan', 'tide-sovereign',
  ];
  return [...two, ...two, ...one].slice(0, 36);
}
