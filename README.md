[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Bounty-hun/kestrel-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Bounty-hun/kestrel-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# KESTREL REACH: The Last Survey

Pilot the survey vessel **SS Halcyon** across the Kestrel Reach, a star chart
of eight worlds. Fly close to a planet and slow down to scan it, collect
Helion ore and survey data, mind your fuel, and dodge the asteroid belts and
the flare of Kestrel Prime. Chart all eight worlds to complete the survey.

An entry for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## How to play

- **WASD / arrow keys** — thrust the ship (it drifts with inertia).
- **Click** — set a nav waypoint; the ship flies there on its own.
- **Space** — focus a scan (scans fill twice as fast while held).
- **P** — pause. **M** — mute.
- Fly inside a planet's dashed scan ring and slow down to scan it. Refuel at
  the gas giant **Karga** or at home station **Solace** (Solace also patches
  the hull). The survey is complete when all 8 worlds are charted; the
  mission fails if the hull is destroyed or the fuel runs out.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network
request. Sounds are synthesised with WebAudio; nothing is downloaded.

## Deterministic screenshots

`?seed=N` fixes the chart. `?shot=start|play|scan|end` (with `&seed=N`)
stages that scene instead of running the loop, so the screenshots in
`screenshots/` are reproducible renders of the game's own code. See
`shots.json` for the four shots.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`.
- `game/src/config.js` — tuning, palette, the eight worlds of the Reach.
- `game/src/random.js` — seeded random (mulberry32).
- `game/src/world.js` — the simulation: ship, planets, asteroids, fuel, hull, log.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesised WebAudio sounds.
- `game/src/render.js` — the 2D canvas renderer: layered deep-space
  background, procedural worlds with atmosphere, directional light and
  per-kind terrain, a detailed SS Halcyon with engine trails and nav lights,
  sensor beams with planet info, a redesigned HUD with segmented meters and
  a colour-coded discovery log, and discovery toasts.
- `game/src/shots.js` — the deterministic screenshot scenes and their autopilot.
- `game/src/main.js` — boot and the game loop.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see [LICENSE](LICENSE).
