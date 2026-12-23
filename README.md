# turbo-tumble-kart-1222

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/jhw1106/turbo-tumble-kart-1222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/jhw1106/turbo-tumble-kart-1222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Turbo Tumble Kart — 12 Tracks × 20 Racers × 41,472 Kart Builds × 6 Modes × 3 Difficulties = 179,159,040 Race Setups**

A pseudo-3D kart racer in plain Canvas 2D: drift, boost and bonk your way past
11 AI rivals drawn from a 20-racer roster — from a coral reef to a torch-lit
castle keep. Every number above is a real, playable axis:

- **12 tracks** — Sunspill Coast, Saffron Dunes, Pinewood Hollow, Bamboo
  Skyway, Sugarplum Circuit, Coral Reef Run (underwater!), Neon Harbor
  Nights, Aurora Frostpeak, Magma Falls, Orbital Ring Station, Crystal
  Cavern and Castle Keep Circuit, each with its own layout, curve character
  (gentle reef sweepers vs tight castle hairpins), hills, ramps, scenery,
  weather (rain, snow, embers, petals, bubbles…) and a checkered start gantry.
- **20 racers** — fox, bear, cat, lizard, owl, zebra, tanuki, rabbit, hippo,
  frog, dino, robot, panda, penguin, koala, giraffe, hedgehog, elephant,
  shark and axolotl, each with speed/accel/handling/weight stats and
  species features (spikes, fins, gills, ears…).
- **41,472 kart builds** — 8 bodies × 6 tires × 6 engines × 4 gliders × 6
  liveries × 6 trails, changing real handling, off-road grip, drift,
  ramp-gliding, paint and the ribbon of rainbow/bubbles/stardust behind you.
- **20 items** — Turbo Caps, Slippery Peel, Seeker Orb, Comet Star, Storm
  Bolt, Boom Barrel, Coin Magnet, Bubble Shield, Ink Slick, Rocket Ride,
  Decoy Box, Triple Turbo Caps, Mega Cap, Super Horn, Feather Hop, Boo
  Buddy, Frostball, Honeybee Swarm, Tailwind Gust and Lucky Clover. Rivals
  use them too.
- **6 modes** — Grand Prix cups (6-race Sunrise / 6-race Starlight / 12-race
  Grand Tour), Time Trial with a saved ghost, Knockout elimination, Balloon
  Battle, 75-second Coin Rush and 75-second Drift Challenge (slide sideways
  for points; AI rivals drift and score too).
- **3 difficulties**, drift mini-turbos, slipstream draft boosts, coins,
  minimap, standings tower, 44 achievements and a trophy cabinet, all saved
  in `localStorage`.
- WebAudio-synthesised engine and effects; no network, no external assets.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or any static server over game/
```

Controls: arrows/WASD drive, SPACE uses the item, SHIFT drifts (release for a
mini-turbo), tuck behind a rival for a slipstream boost, P pauses, ESC
returns to the menu. Mouse picks mode, cup, track, racer, difficulty and
every kart part in the garage.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=51x3fk71&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
