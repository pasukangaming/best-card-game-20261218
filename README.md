# Emberfall Duel

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![make.fun rank](https://make.fun/badge/best-card-game-20261218-0000/pasukangaming/best-card-game-20261218/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![make.fun reward](https://make.fun/badge/best-card-game-20261218-0000/pasukangaming/best-card-game-20261218/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

A card battler of sparks, shields and stolen souls — built for the
[make.fun "Make the best card game" competition](https://make.fun/c/best-card-game-20261218-0000).

## The game

Duel **five rival duelists** across the Ember Court, from Mara at the Ashen
Gate to Nyx, the Eclipse Queen. Each turn you spend energy on cards from
five schools — Ember, Tide, Thorn, Gilded and Void — to damage your rival,
raise shield, heal, draw, or drain their health into your own. Pierce cards
ignore shield; playing three cards in one turn ignites the **Ember Combo**
for bonus damage. Win a duel and draft 1 of 3 offered cards into your deck
before facing the next, stronger rival. Three difficulties, score, win
streaks, synthesized WebAudio sound, and full keyboard play (1–6, Enter,
H, M).

## Run it

Static files, no build step, no network: open `game/index.html` in a
desktop browser, or serve it locally:

```sh
node serve.ts        # http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` + `game/style.css` — the candle-lit card table
- `game/src/cards.js` — the 18-card pool, starter deck, five rivals
- `game/src/ai.js` — rival AI that scores and sequences its plays
- `game/src/audio.js` — WebAudio synth, zero audio files
- `game/src/main.js` — duel flow, drafting, score, screenshots staging
- `main.ts` — hand-in program using the kit's `vendor/makefun-game.ts`
- `screenshots/` — title, mid-duel table, victory draft, defeat

## License

MIT — see [LICENSE](LICENSE).
