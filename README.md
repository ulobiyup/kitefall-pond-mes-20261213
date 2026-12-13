# Kitefall Pond — best-fishing-game-20261213-1200

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ulobiyup/kitefall-pond-mes-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ulobiyup/kitefall-pond-mes-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete, original fishing game that plays offline in a desktop browser from its own
files. Your rod does not cast: a big diamond **kite** drags the lure across the pond on a
second line. Steer the kite against readable wind gusts, drop the lure into a target ring
on the water, and the fish under that ring leaps out and takes it — then arcs through the
air into your bucket.

## How to play

- **Mouse or A/D/W/S** — steer the kite. The wind gauge (top) and the ribbons in the sky
  show the gust pushing it; the lure swings under the kite like a pendulum.
- **SPACE / click** — drop the lure. Land it inside a white ring and that ring's fish
  (Glass Minnow, Ribbon Trout, Moon Carp, Ember Koi, or the rare golden King Sturgeon)
  leaps out on the line. Miss, and you reel up empty.
- **Catch log** (right) counts every fish by species and what it paid. **Shop** keys
  **1/2/3** buy a bigger kite (wider rings count), a glowing lure (fish leap from
  farther), or a longer day (+15 s), paid from your coins.
- A day lasts 90 seconds. **P** pauses, **R** restarts after the day ends.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or just open game/index.html in a desktop browser
```

The entry program (`main.ts`, Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes the judge's `dossier.json` with the
vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=9rf7h7ef&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
