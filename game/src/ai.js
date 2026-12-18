// Emberfall Duel — rival AI. It scores every affordable card in hand,
// then plays the best line it can afford. `skill` (0..1) is how often
// it actually picks that best line instead of a merely decent one.
'use strict';

// Rough value of playing `card` for `me` against `foe`, in "health points".
function scoreCardForAi(card, me, foe) {
  const lethal = foe.hp + foe.shield;
  switch (card.kind) {
    case 'damage': {
      const dealt = Math.min(card.amount, lethal);
      return dealt * 1.15 + (card.amount >= lethal ? 40 : 0) + (card.bonusShield || 0) * 0.7;
    }
    case 'pierce': {
      const dealt = Math.min(card.amount, foe.hp);
      return dealt * 1.3 + (card.amount >= foe.hp ? 40 : 0);
    }
    case 'drain': {
      const missing = me.maxHp - me.hp;
      return Math.min(card.amount, lethal) * 1.1 + Math.min(card.amount, missing) * 0.9;
    }
    case 'shield': {
      // Shield is worth more when hurt or when the foe's hand looks loaded.
      const urgency = me.hp <= me.maxHp * 0.4 ? 1.05 : 0.75;
      return Math.min(card.amount, 14 - me.shield) * urgency + (card.bonusDraw || 0) * 2.2;
    }
    case 'heal': {
      const missing = me.maxHp - me.hp;
      if (missing <= 2) return 0.5;
      return Math.min(card.amount, missing) * 1.0 + (card.bonusDraw || 0) * 2.2;
    }
    case 'draw':
      return card.amount * 2.4 + (me.hand.length <= 2 ? 1.5 : 0);
    case 'energy':
      return card.amount * 1.6;
    case 'rally':
      return Math.min(card.amount, lethal) * 1.1 + (card.bonusDraw || 0) * 2.4;
    default:
      return 1;
  }
}

// Pick the next card the AI plays, or null to end its turn.
// Returns an index into me.hand.
function chooseAiCard(me, foe, skill, rng) {
  const affordable = me.hand
    .map((entry, index) => ({ entry, index, score: scoreCardForAi(entry.card, me, foe) }))
    .filter((option) => option.entry.card.cost <= me.energy && option.score > 1.2);
  if (!affordable.length) return null;
  affordable.sort((a, b) => (b.score / (b.entry.card.cost + 0.6)) - (a.score / (a.entry.card.cost + 0.6)));
  // Energy cards first when they unlock a bigger play this same turn.
  const energyCard = affordable.find((o) => o.entry.card.kind === 'energy');
  const bigPlayLocked = me.hand.some((e) => e.card.cost > me.energy && e.card.kind === 'damage');
  if (energyCard && bigPlayLocked && rng() < skill + 0.25) return energyCard.index;
  if (rng() < skill) return affordable[0].index;
  // A weaker duelist picks among its top few options at random.
  const pool = affordable.slice(0, Math.min(3, affordable.length));
  return pool[Math.floor(rng() * pool.length)].index;
}
