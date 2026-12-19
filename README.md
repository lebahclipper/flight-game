[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/lebahclipper/flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/lebahclipper/flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# ARCHIPELAGO POST — Island Hopper

![Archipelago Post cover: chase view of the mail plane threading a glowing ring past Mount Kora](screenshots/1-cover.jpg)

You are the island mail pilot. From a chase view behind your red-and-cream
seaplane — propeller spinning, instrument panel lit — thread every glowing
orange ring strung across a tropical archipelago of green islands, turquoise
sea and one smoking volcano, then bring her in to land on the Post Island
runway. Crosswinds push you off line, clouds shake the airframe, boost drinks
fuel, and the landing only counts if you arrive slow, level and aligned:
bounce it and you go around with a dented hull, arrive wild and the mail is
lost. Three routes of rising difficulty (Morning Run, Volcano Post, Storm
Mail) unlock in turn, each scored on rings, time, fuel and hull, with a
1–3 star rating for the delivery.

## Controls

| Input | Action |
| --- | --- |
| `←` `→` or `A` / `D` | bank and turn |
| `↑` / `↓` | climb / descend |
| `W` / `S` | throttle up / down |
| Mouse move | gentle steering |
| `SPACE` or hold click | boost (extra fuel burn) |
| `P` | pause |
| `R` | restart route |
| `Enter` | start / next route |
| `M` | mute |

## The routes

1. **Morning Run** — five easy rings up the chain in a light sea breeze.
2. **Volcano Post** — seven rings weaving past Mount Kora, 12 kt crosswind.
3. **Storm Mail** — nine low rings, gusting 18 kt wind, tight fuel.

## Run it locally

No build step and no network: the game is plain static files under `game/`.

```sh
node serve.ts          # then open http://localhost:8080
```

Screenshot scenes render deterministically with `?shot=cover|bank|runway|win`
(see `shots.json`). The make.fun entry program copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/config.js` — constants, islands, the three mail routes
- `game/src/world.js` — terrain heights, clouds, compass helpers
- `game/src/game.js` — flight model, mission, fuel/wind, landing judgement
- `game/src/render.js` — chase camera, sea, islands, rings, runway, plane
- `game/src/hud.js` — instrument panel, compass, landing check, screens
- `game/src/input.js` — keyboard and mouse controls
- `game/src/audio.js` — synthesised engine, chimes and thuds (WebAudio)
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot, frame loop, menu actions

All art is drawn with canvas shapes and all sound is synthesised; there are
no external assets or libraries. MIT licensed.
