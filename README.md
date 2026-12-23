[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mikeytenji/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mikeytenji/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

# Turbo Tiki Kart Cup Deluxe

An 8-kart arcade racer with three themed circuits — beach lagoon, volcano
lava lake and frozen snow lake, each with its own weather (drifting petals,
rising embers, snowfall) and a crowd-filled grandstand at the start line —
plus a points cup across all of them. You start 4th on the grid, race 3 laps
against seven named rivals with racing-line AI, light rubber-banding and
three difficulty tiers (Rookie / Pro / Legend), drift through sweepers
leaving skid marks to charge a mini-turbo, dive down narrow shortcut
branches that cut a whole corner complex, and fight back with six
position-based comeback items drawn through an item roulette: chili boost,
shell shield, coconut drop (whoever hits it spins out once), homing seeker
shell, invincible tiki star, and a coin magnet. Boost pads, coin arcs,
item-crate rows, a start gantry with countdown lights, lap banners, best-lap
and split-delta timing, a wrong-way warning, a speed gauge, live standings,
a minimap that shows the shortcut, and a proper 1-2-3 podium with the full
results table and cumulative cup points finish the package. Pure canvas and
synthesized WebAudio sound: no libraries, no assets, no network.

## Tracks and cup

- **Palm Bay Circuit** (beach) — shortcut branches off just after the start line.
- **Cinder Cone Speedway** (volcano) — lava-field shortcut through the infield.
- **Frostbite Falls GP** (snow) — frozen shortcut across the lake bend.
- **Tiki Cup** — all three tracks back to back, points 15-12-10-8-6-4-2-1 per
  race accumulate to a cup champion. Or pick any single track from the menu.

## How to play

- Arrows / WASD: drive. Space or Shift while steering: drift — sparks turn
  pale, blue, then orange; release for a mini-turbo.
- E or Enter: use your item (or click the item slot). Hit a `?` crate row and
  the item roulette spins before your draw locks in: leaders get defence, the
  back of the pack gets the big weapons.
- Mouse hold: accelerate and steer toward the pointer side.
- P pause, M mute, R restart, Esc back to menu. Menu keys 1-3 pick a track,
  4 or Enter starts the cup, D cycles AI difficulty Rookie / Pro / Legend
  (rival speed, shortcut gambles and item aggression all scale).
- Off-road is slow, the shortcut is fast but narrow, and first across the line
  after lap 3 wins.

Run locally with `node serve.ts` and open the printed localhost address.

## Source layout

- `game/src/cup-three-tracks.js` — track definitions, spline geometry,
  shortcut branch, progress mapping, decorations, grid slots.
- `game/src/kart-physics-and-drift.js` — arcade physics, drift charge and
  mini-turbo tiers, spin-out, kart collisions, lap counting.
- `game/src/ai-rival-racers.js` — rival racing line, bend braking, shortcut
  gambles, item use, rubber-banding, Rookie/Pro/Legend difficulty tiers.
- `game/src/items-comeback-six.js` — the six items, position-based draws,
  hazards and homing projectiles, shared item icons.
- `game/src/render-track-and-karts.js` — themed world, grandstand crowd,
  weather particles, kerbs, gantry, pads, crates, coins, big karts with
  skid marks, sparks, flames, bubbles and spin stars.
- `game/src/hud-standings-minimap.js` — edge HUD with best-lap/split timing,
  item roulette slot, speed gauge, wrong-way warning, standings, minimap,
  menu with track/cup/difficulty select, countdown lights, podium, results.
- `game/src/input-keyboard-mouse.js` — keyboard and mouse control.
- `game/src/audio-synth-engine.js` — synthesized engine hum and effects.
- `game/src/race-director-main.js` — race/cup flow, item roulette pickups,
  split timing, wrong-way detection, standings, finish, and the
  deterministic screenshot staging scenes on all three circuits.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` via the vendored make.fun library.
