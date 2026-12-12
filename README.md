# THE CRUSH DEPTH — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/vivivexa/crush-depth/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/vivivexa/crush-depth/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Built for the [make.fun roguelike deckbuilder bounty](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

Dive deeper to strengthen your cards, forge salvage into power, and vent
before the hull fails. You pilot a brass bathysphere down a branching
chart of 13 rooms to the seabed, fighting abyssal creatures with a deck
of 25 cards, and surface alive — or not at all.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
visit http://localhost:8080). No network, no build step, no assets: every
sprite and sound is generated in code at runtime.

- **Mouse:** click a card, then click a foe to target it. Click rooms on
  the dive chart, cards on the reward screen, and buttons everywhere.
- **Keyboard:** `1`–`5` pick cards, `E` / `Enter` ends the turn, `Esc`
  cancels a targeted card, `M` mutes, `R` dives again from the end screen.
- Add `?seed=12345` to the URL to replay the exact same dive.

## The two systems

- **Depth & pressure.** Every room sits deeper than the last: attacks
  gain +1 damage per 800 m, and a hot pressure gauge (50+) adds +2 more.
  But sinking raises pressure, and past your hull's limit the bathysphere
  groans for 2 hull every turn. Vent cards and vent rooms bleed it off.
- **Salvage & forge.** Sunk foes drop salvage. In a forge room, spend
  3 salvage to rivet a brass upgrade onto a card (+3 damage, +3 block,
  +10 vent) — or thicken the hull and raise its pressure limit instead.

## Contents

- 25 cards in three archetypes (pressure, vent, forge) plus hull craft
- 8 abyssal species, 2 elites and 1 boss, each telegraphing its intent
  (attack / defend / buff / ink) with the number printed large
- 13-room branching dive chart: combat, elite, forge, vent, signal, boss
- 5 passive relics from elites and signals
- Seeded deterministic runs (mulberry32): map, shuffles, rewards, intents
- Procedural canvas art and WebAudio sound, zero external files

## Structure

`game/src/` holds one module per job: `rng`, `cards`, `enemies`,
`mapgen`, `combat`, `forge`, `game` (run state machine), `render`,
`input`, `audio`, `main`. The logic modules have no DOM dependencies, so
whole dives can be simulated headlessly in Node.

## License

MIT — see `LICENSE`.
