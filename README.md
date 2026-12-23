# turbo-tumble-kart-1222

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/jhw1106/turbo-tumble-kart-1222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/jhw1106/turbo-tumble-kart-1222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Turbo Tumble Kart — 10 Tracks × 16 Racers × 6,912 Kart Builds × 5 Modes × 3 Difficulties = 16,588,800 Race Setups**

A pseudo-3D kart racer in plain Canvas 2D: drift, boost and bonk your way past
11 AI rivals drawn from a 16-racer roster. Every number above is a real,
playable axis:

- **10 tracks** — Sunspill Coast, Saffron Dunes, Pinewood Hollow, Bamboo
  Skyway, Sugarplum Circuit, Neon Harbor Nights, Aurora Frostpeak, Magma
  Falls, Orbital Ring Station and Crystal Cavern, each with its own layout,
  hills, hairpins, ramps, scenery, weather (rain, snow, embers, petals…) and
  a checkered start gantry.
- **16 racers** — fox, bear, cat, lizard, owl, zebra, tanuki, rabbit, hippo,
  frog, dino, robot, panda, penguin, koala and giraffe, each with
  speed/accel/handling/weight stats and species ears.
- **6,912 kart builds** — 8 bodies × 6 tires × 6 engines × 4 gliders × 6
  liveries, changing real handling, off-road grip, drift, ramp-gliding and
  paint.
- **16 items** — Turbo Caps, Slippery Peel, Seeker Orb, Comet Star, Storm
  Bolt, Boom Barrel, Coin Magnet, Bubble Shield, Ink Slick, Rocket Ride,
  Decoy Box, Triple Turbo Caps, Mega Cap, Super Horn, Feather Hop and Boo
  Buddy. Rivals use them too.
- **5 modes** — Grand Prix cups (5-race Sunrise / 5-race Starlight / 10-race
  Grand Tour), Time Trial with a saved ghost, Knockout elimination, Balloon
  Battle and 75-second Coin Rush.
- **3 difficulties**, drift mini-turbos, slipstream draft boosts, coins,
  minimap, standings tower, 36 achievements and a trophy cabinet, all saved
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
