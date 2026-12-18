# Tidebound — Duel of the Drowned Crown

![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/iiinaul1025/tidebound-card-duel/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/iiinaul1025/tidebound-card-duel/reward.svg)

An original deep-sea card duel built for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).
You face **Captain Morvain**, scourge of the Drowned Crown, in a 30-HP duel of
tides, chains and readable intent.

![The Tidebound table mid-duel](screenshots/01-table.jpg)

## How to play

- **Goal:** reduce Captain Morvain from 30 HP to 0 before he sinks you.
- **Tide ◆** is your energy — your maximum grows by 1 each turn (up to 10) and
  refills every turn. You draw 1 card per turn; hand limit 8, board limit 5.
- **Morvain plays face-up:** his hand is visible and an **Intent** bar forecasts
  his next turn ("Intent: cast Boiling Surge + crash into your Guard"), so every
  loss is a lesson, not a surprise.
- **Four factions**, each with its own colour *and* sigil shape:
  🔥 Ember (burn), 💧 Tide (frost & draw), 🌿 Thorn (growth & healing),
  ⭐ Star (shield & light). 28 original cards across the pool.
- **Chains ⛓:** the second card of a faction in one turn fires a bonus —
  Ember deals 1 to all enemies, Tide draws a card, Thorn gives your crew
  +0/+2, Star grants 2 Shield.
- **Keywords:** Guard (must be attacked first), Charge (attacks immediately),
  Lifesteal (heals you for damage dealt), Frostbite (freezes what it wounds).
- **Fatigue:** drawing from an empty deck hurts more each time — finish the
  duel before the sea runs dry.

## Controls

| Input | Action |
|---|---|
| Click a glowing card | Play it (targeted spells then ask for a target) |
| Click a green minion, then a red target | Attack |
| Keys `1`–`8` | Play that hand card |
| `E` | End turn |
| `H` | Captain's Handbook (help) |
| `R` | Restart the duel |
| `Enter` | Start / play again |

## Run it offline

No build step, no network requests, no external assets — sound is synthesised
with WebAudio and every icon is inline SVG. Serve the `game/` folder with any
static server (ES modules need http, not file://) and open it in a desktop
browser:

```sh
cd game && python3 -m http.server 8000
# then visit localhost:8000 in your browser
```

Deterministic scenes for screenshots: `?shot=title|table|win|loss&seed=7`.

## Project layout

- `game/index.html` + `game/css/table.css` — the brass-rimmed deep-sea table
- `game/src/cards.js` — the 28-card pool and four factions
- `game/src/state.js` — pure rules engine (turns, chains, combat, fatigue)
- `game/src/ai.js` — Morvain's greedy brain and his Intent forecast
- `game/src/render.js` — table, cards, overlays, floating combat text
- `game/src/audio.js` — WebAudio-synthesised splashes, chains and fanfares
- `game/src/main.js` — input wiring, animated enemy turn, screenshot scenes
- `main.ts` — copies `game/` + `screenshots/` to the output dir and builds
  `dossier.json` via `vendor/makefun-game.ts`

## License

MIT — see [LICENSE](LICENSE).
