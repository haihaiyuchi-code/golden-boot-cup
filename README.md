# Golden Boot Cup

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/haihaiyuchi-code/golden-boot-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/haihaiyuchi-code/golden-boot-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original five-a-side soccer game under floodlights. Harbor Azure
(you, in blue) face the Crimson Comets in a 90-minute cup match: dribble,
pass, charge your shots, slide-tackle, beat the goalkeeper — and watch the
scoreboard and clock all the way to full time.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # then open http://localhost:8080
```

The game is static files only and makes no network requests; all art is drawn
on canvas and all sound is synthesised with WebAudio.

- **Move:** WASD or arrow keys; **Shift** sprints (watch the stamina bar)
- **Pass:** E — plays it to the teammate your mouse is aiming at
- **Shoot:** hold Space or the mouse button to charge, release to fire
  toward the mouse
- **Tackle:** Space while defending; **Q** switches player
- **P** pauses, **M** mutes, **R** restarts; pick Rookie / Pro / Legend
  with keys 1–3 or the menu buttons

## The match

Two full teams of five (goalkeeper, two defenders, midfielder, forward) with
formation AI: opponents press, cover and counter-attack, goalkeepers track
the ball and parry hard shots, and the ball obeys posts, throw-ins, corners
and goal kicks. Goals trigger a celebration and a kick-off restart; at
90:00 the whistle blows and the full-time screen shows shots, possession and
tackles won.

## Layout

- `game/` — the playable game (`index.html` plus `src/` modules: `match.js`
  simulation and AI, `render.js` pitch, kits and screens, `audio.js`
  synthesised sound, `main.js` input and the game loop)
- `screenshots/` — four real renders of the game; the first is the cover
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
  (locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`)

MIT licensed; see `LICENSE`.
