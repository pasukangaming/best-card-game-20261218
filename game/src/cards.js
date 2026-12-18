// Emberfall Duel — the card pool. Every card is an original design:
// cost in energy, a suit-flavoured school, and one clear effect.
'use strict';

const SCHOOLS = {
  ember:  { label: 'Ember',  glyph: '◆', color: '#e4572e' },
  tide:   { label: 'Tide',   glyph: '≈', color: '#2e86ab' },
  thorn:  { label: 'Thorn',  glyph: '♣', color: '#4c956c' },
  gilded: { label: 'Gilded', glyph: '★', color: '#c99700' },
  void:   { label: 'Void',   glyph: '☾', color: '#7b5ea7' },
};

// effect kinds: damage, shield, heal, draw, energy, drain, pierce, rally
const CARD_POOL = [
  { id: 'cinder-jab',    name: 'Cinder Jab',     school: 'ember',  cost: 1, kind: 'damage', amount: 5,  rarity: 'common',
    text: 'Deal 5 damage.', flavor: 'A spark with opinions.' },
  { id: 'ember-lance',   name: 'Ember Lance',    school: 'ember',  cost: 2, kind: 'damage', amount: 8,  rarity: 'common',
    text: 'Deal 8 damage.', flavor: 'Pointed end first.' },
  { id: 'falling-star',  name: 'Falling Star',   school: 'ember',  cost: 3, kind: 'damage', amount: 12, rarity: 'rare',
    text: 'Deal 12 damage.', flavor: 'Wish carefully.' },
  { id: 'kindle',        name: 'Kindle',         school: 'ember',  cost: 0, kind: 'energy', amount: 1,  rarity: 'common',
    text: 'Gain 1 energy this turn.', flavor: 'Small fire, big plans.' },
  { id: 'phoenix-rite',  name: 'Phoenix Rite',   school: 'ember',  cost: 3, kind: 'drain',  amount: 6,  rarity: 'epic',
    text: 'Deal 6 damage and heal 6.', flavor: 'Ashes are just a draft.' },
  { id: 'tide-wall',     name: 'Tide Wall',      school: 'tide',   cost: 1, kind: 'shield', amount: 5,  rarity: 'common',
    text: 'Gain 5 shield.', flavor: 'The sea says no.' },
  { id: 'deep-current',  name: 'Deep Current',   school: 'tide',   cost: 1, kind: 'draw',   amount: 2,  rarity: 'common',
    text: 'Draw 2 cards.', flavor: 'It brings things back.' },
  { id: 'riptide',       name: 'Riptide',        school: 'tide',   cost: 2, kind: 'pierce', amount: 5,  rarity: 'rare',
    text: 'Deal 5 damage through shield.', flavor: 'Under, not over.' },
  { id: 'moonwell',      name: 'Moonwell',       school: 'tide',   cost: 2, kind: 'heal',   amount: 6,  rarity: 'common',
    text: 'Heal 6 health.', flavor: 'Cold, bright, kind.' },
  { id: 'thorn-guard',   name: 'Thorn Guard',    school: 'thorn',  cost: 1, kind: 'shield', amount: 4,  rarity: 'common',
    text: 'Gain 4 shield and draw 1.', flavor: 'Hug at your own risk.', bonusDraw: 1 },
  { id: 'briar-strike',  name: 'Briar Strike',   school: 'thorn',  cost: 2, kind: 'damage', amount: 5,  rarity: 'common',
    text: 'Deal 5 damage, gain 3 shield.', flavor: 'It bites both ways.', bonusShield: 3 },
  { id: 'wildbloom',     name: 'Wildbloom',      school: 'thorn',  cost: 2, kind: 'heal',   amount: 5,  rarity: 'rare',
    text: 'Heal 5 and draw 1.', flavor: 'Spring, weaponised.', bonusDraw: 1 },
  { id: 'gilded-feint',  name: 'Gilded Feint',   school: 'gilded', cost: 1, kind: 'rally',  amount: 3,  rarity: 'rare',
    text: 'Deal 3 damage and draw 1.', flavor: 'Look at the shiny hand.', bonusDraw: 1 },
  { id: 'coin-cascade',  name: 'Coin Cascade',   school: 'gilded', cost: 2, kind: 'energy', amount: 3,  rarity: 'rare',
    text: 'Gain 3 energy this turn.', flavor: 'Spend money to make money.' },
  { id: 'kings-decree',  name: "King's Decree",  school: 'gilded', cost: 4, kind: 'damage', amount: 14, rarity: 'epic',
    text: 'Deal 14 damage.', flavor: 'Signed in fire.' },
  { id: 'void-needle',   name: 'Void Needle',    school: 'void',   cost: 1, kind: 'pierce', amount: 3,  rarity: 'common',
    text: 'Deal 3 damage through shield.', flavor: 'It finds the seam.' },
  { id: 'soul-siphon',   name: 'Soul Siphon',    school: 'void',   cost: 2, kind: 'drain',  amount: 4,  rarity: 'rare',
    text: 'Deal 4 damage and heal 4.', flavor: 'A fair trade. For you.' },
  { id: 'eclipse',       name: 'Eclipse',        school: 'void',   cost: 3, kind: 'shield', amount: 10, rarity: 'epic',
    text: 'Gain 10 shield.', flavor: 'The dark keeps its word.' },
];

const CARD_BY_ID = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

// The starting deck both duelists draw from (ids, with repeats).
const STARTER_DECK = [
  'cinder-jab', 'cinder-jab', 'cinder-jab', 'ember-lance', 'ember-lance',
  'tide-wall', 'tide-wall', 'deep-current', 'moonwell', 'kindle',
  'thorn-guard', 'thorn-guard', 'briar-strike', 'void-needle', 'gilded-feint',
  'cinder-jab', 'ember-lance', 'tide-wall', 'riptide', 'soul-siphon',
];

// Rival duelists, one per level. Later rivals hit harder and think better.
const RIVALS = [
  { name: 'Mara, Ashen Duelist',  place: 'The Ashen Gate',   portrait: '♞', hp: 28, skill: 0.35, bonus: [] },
  { name: 'Captain Brine',        place: 'The Salt Docks',   portrait: '♝', hp: 34, skill: 0.55, bonus: ['riptide', 'tide-wall'] },
  { name: 'Sister Briar',         place: 'The Thorn Chapel', portrait: '♟', hp: 40, skill: 0.7,  bonus: ['wildbloom', 'briar-strike', 'eclipse'] },
  { name: 'The Gilded Usurper',   place: 'The Coin Throne',  portrait: '♛', hp: 46, skill: 0.85, bonus: ['kings-decree', 'coin-cascade', 'falling-star'] },
  { name: 'Nyx, Eclipse Queen',   place: 'The Umbral Court', portrait: '♚', hp: 54, skill: 1.0,  bonus: ['eclipse', 'phoenix-rite', 'kings-decree', 'soul-siphon'] },
];

function makeDeck(extraIds, rng) {
  const ids = STARTER_DECK.concat(extraIds || []);
  const deck = ids.map((id, i) => ({ uid: id + '#' + i + '#' + Math.floor(rng() * 1e9), card: CARD_BY_ID[id] }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Three distinct upgrade offers after a victory, weighted toward rarer cards.
function upgradeOffers(rng) {
  const bag = [];
  for (const card of CARD_POOL) {
    const weight = card.rarity === 'epic' ? 2 : card.rarity === 'rare' ? 3 : 2;
    for (let i = 0; i < weight; i++) bag.push(card);
  }
  const picked = [];
  while (picked.length < 3) {
    const card = bag[Math.floor(rng() * bag.length)];
    if (!picked.includes(card)) picked.push(card);
  }
  return picked;
}
