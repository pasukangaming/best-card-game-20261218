// Emberfall Duel — game flow: title, five rival duels, deck upgrades
// between victories, score and streak. Mouse and keyboard both play.
'use strict';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// Deterministic RNG when a seed is in the URL (used for screenshots),
// otherwise a fresh shuffle every visit.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = params.has('seed') ? mulberry32(Number(params.get('seed')) || 1) : Math.random;

const DIFFICULTIES = {
  apprentice: { label: 'Apprentice', hpBonus: -4, skillBonus: -0.2, scoreMult: 1 },
  adept:      { label: 'Adept',      hpBonus: 0,  skillBonus: 0,    scoreMult: 1.5 },
  archon:     { label: 'Archon',     hpBonus: 8,  skillBonus: 0.15, scoreMult: 2.5 },
};

const game = {
  screen: 'title', // title | battle | win | loss | champion
  difficulty: 'adept',
  level: 1,
  score: 0,
  streak: 0,
  bestStreak: Number(localStorage.getItem('emberfall-best-streak') || 0),
  myBonusCards: [],
  hero: null,
  foe: null,
  turn: 'hero',
  cardsPlayedThisTurn: 0,
  comboFired: false,
  busy: false,
  logLines: [],
};

function newFighter(name, hp) {
  return {
    name, hp, maxHp: hp, shield: 0, energy: 3, maxEnergy: 3,
    deck: [], hand: [], discard: [],
  };
}

function rivalForLevel(level) {
  const base = RIVALS[Math.min(level - 1, RIVALS.length - 1)];
  const laps = Math.floor((level - 1) / RIVALS.length);
  return {
    ...base,
    name: laps ? base.name + ' +' + laps : base.name,
    hp: base.hp + laps * 10,
    skill: Math.min(1, base.skill + laps * 0.05),
  };
}

function startCampaign() {
  game.level = 1;
  game.score = 0;
  game.streak = 0;
  game.myBonusCards = [];
  startBattle();
}

function startBattle() {
  const rival = rivalForLevel(game.level);
  const diff = DIFFICULTIES[game.difficulty];
  game.hero = newFighter('You', 30 + Math.min(10, (game.level - 1) * 2));
  game.foe = newFighter(rival.name, Math.max(12, rival.hp + diff.hpBonus));
  game.foe.skill = Math.max(0.05, Math.min(1, rival.skill + diff.skillBonus));
  game.foe.portrait = rival.portrait;
  game.foe.place = rival.place;
  game.hero.deck = makeDeck(game.myBonusCards, rng);
  game.foe.deck = makeDeck(rival.bonus, rng);
  game.turn = 'hero';
  game.busy = false;
  game.logLines = [];
  drawCards(game.hero, 5, true);
  drawCards(game.foe, 5, true);
  beginTurn(game.hero, true);
  game.screen = 'battle';
  hideOverlay();
  log(`<b>${rival.name}</b> waits at ${rival.place}. First to fall loses the duel.`);
  render();
}

function drawCards(fighter, count, silent) {
  for (let i = 0; i < count; i++) {
    if (!fighter.deck.length) {
      if (!fighter.discard.length) return;
      fighter.deck = fighter.discard.splice(0).sort(() => rng() - 0.5);
      // Ember fatigue: reshuffling burns, and burns worse every time,
      // so a duel can never stall forever behind shields and healing.
      fighter.fatigue = (fighter.fatigue || 0) + 2;
      fighter.hp = Math.max(0, fighter.hp - fighter.fatigue);
      log(`<b>Ember fatigue!</b> ${fighter.name} reshuffles and takes ${fighter.fatigue} damage.`);
    }
    if (fighter.hand.length >= 7) return;
    fighter.hand.push(fighter.deck.pop());
  }
  if (!silent && fighter === game.hero) SoundKit.play('draw');
}

function beginTurn(fighter, firstTurn) {
  // Half of any leftover shield fades; energy refills to the current cap.
  fighter.shield = Math.floor(fighter.shield / 2);
  fighter.energy = fighter.maxEnergy;
  if (fighter === game.hero) {
    game.cardsPlayedThisTurn = 0;
    game.comboFired = false;
  }
  if (!firstTurn) drawCards(fighter, 1);
}

// Energy cap grows by one each full round for both duelists (max 6),
// so late-duel turns can chain the expensive epic cards.
function growEnergy() {
  let grew = false;
  for (const fighter of [game.hero, game.foe]) {
    if (fighter.maxEnergy < 6) { fighter.maxEnergy += 1; grew = true; }
  }
  if (grew) log(`<b>The embers flare</b> — energy cap rises to ${game.hero.maxEnergy}⚡.`);
}

function log(html) {
  game.logLines.unshift(html);
  game.logLines = game.logLines.slice(0, 3);
}

function floatText(zoneId, text, color) {
  const zone = $(zoneId);
  const layer = $('fx-layer');
  if (!zone || !layer) return;
  const z = zone.getBoundingClientRect();
  const l = layer.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.color = color;
  el.style.left = (z.left - l.left + z.width / 2 - 30 + rng() * 60) + 'px';
  el.style.top = (z.top - l.top + 6) + 'px';
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function shake(zoneId) {
  const el = $(zoneId);
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

// Apply one card's effect. Returns a short log sentence.
function applyCard(attacker, defender, card) {
  const who = attacker === game.hero ? 'You play' : attacker.name.split(',')[0] + ' plays';
  let detail = '';
  const dealDamage = (amount, pierce) => {
    let remaining = amount;
    if (!pierce && defender.shield > 0) {
      const blocked = Math.min(defender.shield, remaining);
      defender.shield -= blocked;
      remaining -= blocked;
      if (blocked) detail += ` Shield absorbs ${blocked}.`;
    }
    defender.hp = Math.max(0, defender.hp - remaining);
    if (remaining > 0) {
      floatText(defender === game.hero ? 'player-zone' : 'opponent-zone', '-' + remaining + ' ♥', '#ff8a75');
      shake(defender === game.hero ? 'player-zone' : 'opponent-zone');
    }
    return remaining;
  };
  const heal = (amount) => {
    const healed = Math.min(amount, attacker.maxHp - attacker.hp);
    attacker.hp += healed;
    if (healed > 0) floatText(attacker === game.hero ? 'player-zone' : 'opponent-zone', '+' + healed + ' ♥', '#7be495');
    return healed;
  };

  switch (card.kind) {
    case 'damage': dealDamage(card.amount, false); SoundKit.play('hit'); break;
    case 'pierce': dealDamage(card.amount, true); SoundKit.play('pierce'); break;
    case 'drain': { const dealt = dealDamage(card.amount, false); heal(dealt); SoundKit.play('hit'); break; }
    case 'shield':
      attacker.shield = Math.min(20, attacker.shield + card.amount);
      floatText(attacker === game.hero ? 'player-zone' : 'opponent-zone', '🛡 +' + card.amount, '#a8d8ff');
      SoundKit.play('shield'); break;
    case 'heal': heal(card.amount); SoundKit.play('heal'); break;
    case 'draw': drawCards(attacker, card.amount); SoundKit.play('draw'); break;
    case 'energy':
      attacker.energy += card.amount;
      floatText(attacker === game.hero ? 'player-zone' : 'opponent-zone', '⚡ +' + card.amount, '#f2b544');
      SoundKit.play('energy'); break;
    case 'rally': dealDamage(card.amount, false); SoundKit.play('hit'); break;
  }
  if (card.bonusShield) attacker.shield = Math.min(20, attacker.shield + card.bonusShield);
  if (card.bonusDraw) drawCards(attacker, card.bonusDraw);
  log(`<b>${who} ${card.name}</b> — ${card.text}${detail}`);
}

function checkBattleEnd() {
  if (game.foe.hp <= 0) { onVictory(); return true; }
  if (game.hero.hp <= 0) { onDefeat(); return true; }
  return false;
}

function playHeroCard(index) {
  if (game.screen !== 'battle' || game.turn !== 'hero' || game.busy) return;
  const entry = game.hero.hand[index];
  if (!entry) return;
  if (entry.card.cost > game.hero.energy) {
    SoundKit.play('denied');
    log(`<b>Not enough energy</b> for ${entry.card.name} — it costs ${entry.card.cost}⚡.`);
    render();
    return;
  }
  game.hero.energy -= entry.card.cost;
  game.hero.hand.splice(index, 1);
  game.hero.discard.push(entry);
  game.cardsPlayedThisTurn += 1;
  applyCard(game.hero, game.foe, entry.card);
  game.score += 5 + entry.card.cost * 2;
  if (game.cardsPlayedThisTurn >= 3 && !game.comboFired) {
    game.comboFired = true;
    game.foe.hp = Math.max(0, game.foe.hp - 4);
    game.score += 40;
    floatText('opponent-zone', 'EMBER COMBO -4 ♥', '#f2b544');
    log('<b>Ember Combo!</b> Three cards in one turn ignite for 4 bonus damage.');
    SoundKit.play('combo');
  }
  render();
  checkBattleEnd();
}

function endHeroTurn() {
  if (game.screen !== 'battle' || game.turn !== 'hero' || game.busy) return;
  game.turn = 'foe';
  game.busy = true;
  SoundKit.play('turn');
  beginTurn(game.foe, false);
  render();
  setTimeout(foeAct, 650);
}

function foeAct() {
  if (game.screen !== 'battle') return;
  const index = chooseAiCard(game.foe, game.hero, game.foe.skill, rng);
  if (index === null) {
    log(`<b>${game.foe.name.split(',')[0]}</b> ends the turn.`);
    growEnergy();
    game.turn = 'hero';
    game.busy = false;
    beginTurn(game.hero, false);
    $('foe-played').innerHTML = '';
    SoundKit.play('turn');
    render();
    return;
  }
  const entry = game.foe.hand.splice(index, 1)[0];
  game.foe.energy -= entry.card.cost;
  game.foe.discard.push(entry);
  $('foe-played').innerHTML = cardHtml(entry.card, { mini: true });
  applyCard(game.foe, game.hero, entry.card);
  render();
  if (checkBattleEnd()) return;
  setTimeout(foeAct, 820);
}

function onVictory() {
  game.screen = 'win';
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  localStorage.setItem('emberfall-best-streak', String(game.bestStreak));
  const diff = DIFFICULTIES[game.difficulty];
  const gained = Math.round((150 + game.level * 50 + game.hero.hp * 4) * diff.scoreMult);
  game.score += gained;
  SoundKit.play('win');
  render();
  const champion = game.level >= RIVALS.length && game.streak >= RIVALS.length;
  const offers = upgradeOffers(rng);
  showPanel(`
    <div class="trophy">${champion ? '👑' : '🏆'}</div>
    <h2>${champion ? 'CHAMPION OF THE EMBER COURT!' : 'VICTORY!'}</h2>
    <p class="tagline">${game.foe.name} yields at ${game.foe.place}.</p>
    <div class="final-stats">Score <b>${game.score}</b> · Win streak <b>${game.streak}</b> · Health left <b>${game.hero.hp} ♥</b></div>
    <p>Choose one card to add to your deck for the next duel:</p>
    <div class="offer-row">${offers.map((c, i) => cardHtml(c, { offerIndex: i })).join('')}</div>
    <button class="ghost-btn" id="skip-offer">Skip — keep my deck lean</button>
  `);
  offers.forEach((card, i) => {
    $('offer-' + i).addEventListener('click', () => {
      game.myBonusCards.push(card.id);
      SoundKit.play('combo');
      game.level += 1;
      startBattle();
    });
  });
  $('skip-offer').addEventListener('click', () => { game.level += 1; startBattle(); });
}

function onDefeat() {
  game.screen = 'loss';
  game.streak = 0;
  SoundKit.play('lose');
  render();
  showPanel(`
    <div class="trophy">🌑</div>
    <h2>DEFEAT</h2>
    <p class="tagline">${game.foe.name} stands over the ashes at ${game.foe.place}.</p>
    <div class="final-stats">Final score <b>${game.score}</b> · Reached <b>Level ${game.level}</b> · Best streak <b>${game.bestStreak}</b></div>
    <p>Tip: shield before the big turns, save a pierce card for a shielded rival,
       and play three cards in one turn to ignite the <b>Ember Combo</b>.</p>
    <button class="big-btn" id="retry-btn">↻ Duel again</button>
    <button class="ghost-btn" id="title-btn">Back to title</button>
  `);
  $('retry-btn').addEventListener('click', startCampaign);
  $('title-btn').addEventListener('click', showTitle);
}

function cardHtml(card, opts = {}) {
  const school = SCHOOLS[card.school];
  const art = { damage: '⚔️', pierce: '🗡️', drain: '🩸', shield: '🛡️', heal: '💚', draw: '🃏', energy: '⚡', rally: '🎺' }[card.kind];
  const classes = ['card', 'rarity-' + card.rarity, opts.mini ? 'mini' : '', opts.unaffordable ? 'unaffordable' : ''].join(' ');
  const idAttr = opts.offerIndex !== undefined ? ` id="offer-${opts.offerIndex}"` : '';
  const keyHint = opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : '';
  return `<button class="${classes}"${idAttr} data-card="${card.id}" ${opts.disabled ? 'disabled' : ''}
      title="${card.name} (${card.cost} energy) — ${card.text}">
    <span class="card-head" style="background:${school.color}">
      <span class="cost">${card.cost}</span><span>${card.name}</span>
    </span>
    <div class="art">${art}</div>
    <div class="school">${school.glyph} ${school.label} · ${card.rarity}</div>
    <div class="card-text">${card.text}</div>
    <div class="flavor">“${card.flavor}”</div>${keyHint}
  </button>`;
}

function render() {
  const { hero, foe } = game;
  $('level-pill').textContent = `Level ${game.level} · ${foe ? foe.place : 'The Ashen Gate'}`;
  $('score-pill').textContent = 'Score ' + game.score;
  $('streak-pill').textContent = 'Streak ' + game.streak + (game.bestStreak ? ` (best ${game.bestStreak})` : '');
  if (!hero || !foe) return;
  $('foe-name').textContent = foe.name;
  $('foe-portrait').textContent = foe.portrait || '♞';
  $('foe-hp-fill').style.width = (100 * foe.hp / foe.maxHp) + '%';
  $('foe-hp-text').textContent = `${foe.hp} / ${foe.maxHp}`;
  $('foe-shield').textContent = '🛡 Shield ' + foe.shield;
  $('foe-deck').textContent = 'Deck ' + foe.deck.length;
  $('foe-energy').textContent = '⚡ ' + foe.energy;
  $('foe-hand').innerHTML = foe.hand.map((_, i) =>
    `<div class="card-back" style="--tilt:${(i - foe.hand.length / 2) * 3}deg">◆</div>`).join('');
  $('hero-hp-fill').style.width = (100 * hero.hp / hero.maxHp) + '%';
  $('hero-hp-text').textContent = `${hero.hp} / ${hero.maxHp}`;
  $('hero-shield').textContent = '🛡 Shield ' + hero.shield;
  $('hero-deck').textContent = 'Deck ' + hero.deck.length;
  $('hero-discard').textContent = 'Discard ' + hero.discard.length;
  $('energy-now').textContent = hero.energy;
  $('energy-max').textContent = hero.maxEnergy;
  $('turn-banner').textContent = game.screen !== 'battle'
    ? (game.screen === 'win' ? '🏆 Duel won!' : game.screen === 'loss' ? '🌑 Duel lost' : 'Emberfall Duel')
    : game.turn === 'hero'
      ? '⚔ Your turn — play cards, then end your turn'
      : `⏳ ${foe.name.split(',')[0]} is plotting…`;
  $('battle-log').innerHTML = game.logLines.join('<br>');
  $('end-turn-btn').disabled = game.turn !== 'hero' || game.busy || game.screen !== 'battle';
  document.querySelectorAll('.combo-pips i').forEach((pip, i) => {
    pip.classList.toggle('lit', game.cardsPlayedThisTurn > i);
  });
  $('hand').innerHTML = hero.hand.map((entry, i) => cardHtml(entry.card, {
    keyHint: i + 1,
    unaffordable: entry.card.cost > hero.energy || game.turn !== 'hero',
    disabled: game.turn !== 'hero' || game.busy,
  })).join('');
  document.querySelectorAll('#hand .card').forEach((el, i) => {
    el.addEventListener('click', () => playHeroCard(i));
  });
}

function showPanel(html) {
  $('panel').innerHTML = html;
  $('overlay').classList.add('show');
}
function hideOverlay() { $('overlay').classList.remove('show'); }

function showTitle() {
  game.screen = 'title';
  if (!game.hero) { // dress the table behind the title panel
    game.level = 1; game.score = 0; game.streak = 0;
    const rival = RIVALS[0];
    game.hero = newFighter('You', 30);
    game.foe = newFighter(rival.name, rival.hp);
    game.foe.portrait = rival.portrait; game.foe.place = rival.place;
    game.hero.deck = makeDeck([], rng); game.foe.deck = makeDeck([], rng);
    drawCards(game.hero, 5, true); drawCards(game.foe, 5, true);
    game.logLines = ['<b>Five rivals</b> guard the Ember Court. Beat them all.'];
  }
  render();
  showPanel(`
    <h1>◆ EMBERFALL DUEL</h1>
    <p class="tagline">A card battler of sparks, shields and stolen souls.</p>
    <p>Duel <b>five rival duelists</b> across the Ember Court. Play cards with your
       energy, guard with shield, pierce theirs, and ignite the <b>Ember Combo</b> —
       then draft a new card into your deck after every victory.</p>
    <div class="difficulty-row">
      ${Object.entries(DIFFICULTIES).map(([key, d]) => `
        <button class="difficulty ${game.difficulty === key ? 'selected' : ''}" data-diff="${key}">
          <b>${d.label}</b><span>${key === 'apprentice' ? 'Gentler rivals, ×1 score'
            : key === 'adept' ? 'A fair fight, ×1.5 score' : 'Ruthless rivals, ×2.5 score'}</span>
        </button>`).join('')}
    </div>
    <button class="big-btn" id="start-btn">⚔ Start the duel</button>
    <button class="ghost-btn" id="how-btn">How to play</button>
    ${game.bestStreak ? `<p>Best win streak so far: <b>${game.bestStreak}</b></p>` : ''}
  `);
  document.querySelectorAll('.difficulty').forEach((el) => {
    el.addEventListener('click', () => { game.difficulty = el.dataset.diff; SoundKit.play('click'); showTitle(); });
  });
  $('start-btn').addEventListener('click', () => { SoundKit.play('turn'); startCampaign(); });
  $('how-btn').addEventListener('click', showHelp);
}

function showHelp() {
  const back = game.screen;
  showPanel(`
    <h2>How to play</h2>
    <div class="rules-grid">
      <div><b>Goal</b> — reduce your rival to 0 ♥ before they do the same to you.</div>
      <div><b>Energy ⚡</b> — cards cost energy (the gold orb). It refills each turn and grows as the duel goes on.</div>
      <div><b>Shield 🛡</b> — absorbs damage before health; half of it fades at the start of your turn. Pierce cards ignore it.</div>
      <div><b>Ember Combo</b> — play 3 cards in one turn for 4 bonus damage.</div>
      <div><b>Draft</b> — win a duel, then add 1 of 3 offered cards to your deck.</div>
      <div><b>Controls</b> — click a card or press 1–6 · Enter ends your turn · H help · M sound.</div>
    </div>
    <button class="big-btn" id="help-back">Back</button>
  `);
  $('help-back').addEventListener('click', () => {
    if (back === 'battle') hideOverlay(); else showTitle();
  });
}

$('end-turn-btn').addEventListener('click', endHeroTurn);
$('help-btn').addEventListener('click', showHelp);
$('sound-btn').addEventListener('click', () => {
  $('sound-btn').textContent = SoundKit.toggle() ? '♪ Sound on' : '♪ Sound off';
});
document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key >= '1' && key <= '6') playHeroCard(Number(key) - 1);
  else if (key === 'enter' || key === ' ') {
    if (game.screen === 'battle') { event.preventDefault(); endHeroTurn(); }
    else if (game.screen === 'title') startCampaign();
  } else if (key === 'h') showHelp();
  else if (key === 'm') $('sound-btn').click();
});

// Screenshot staging (?shot=title|play|win|loss&seed=N): real game states,
// arranged deterministically so the maker can capture them in a browser.
function stageShot(kind) {
  if (kind === 'title') { showTitle(); return; }
  startCampaign();
  if (kind === 'play') {
    // A lively mid-duel: some damage done, shield up, combo one card away,
    // and a hand that shows off several schools at once.
    game.hero.hand = ['falling-star', 'tide-wall', 'soul-siphon', 'kindle', 'gilded-feint']
      .map((id, i) => ({ uid: 'shot-' + i, card: CARD_BY_ID[id] }));
    game.hero.energy = 4;
    game.hero.maxEnergy = 4;
    game.foe.hp = Math.max(9, game.foe.hp - 13);
    game.hero.hp = 24;
    game.hero.shield = 6;
    game.foe.shield = 4;
    game.cardsPlayedThisTurn = 2;
    game.score = 320;
    game.streak = 2;
    $('foe-played').innerHTML = cardHtml(CARD_BY_ID['ember-lance'], { mini: true });
    game.logLines = [
      '<b>You play Ember Lance</b> — Deal 8 damage. Shield absorbs 3.',
      '<b>Mara plays Tide Wall</b> — Gain 5 shield.',
      '<b>Ember Combo</b> is one card away…',
    ];
    render();
  } else if (kind === 'win') {
    game.foe.hp = 0; game.hero.hp = 18; game.score = 640; game.streak = 2;
    onVictory();
  } else if (kind === 'loss') {
    game.hero.hp = 0; game.foe.hp = 11; game.score = 285;
    onDefeat();
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot); else showTitle();
