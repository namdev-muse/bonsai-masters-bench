# The Bonsai Master's Bench

A 3D bonsai shaping puzzle for the browser. Trim a foliage pad and it
thins by one step — but every pad joined to it by a branch drinks the
redirected vigor and grows. Bring every pad to **ideal** before the
cut budget runs out.

**Play:** https://namdev-muse.github.io/bonsai-masters-bench/

![The hanging scroll over the bench](docs/screenshots/menu.png)

## How to play

- **Click a pad** to trim it, or move the vermilion ring with the
  **arrow keys / WASD** and trim with **Enter / Space**. Number keys
  **1–9** trim a pad directly. **Tab** cycles the ring.
- Each pad is **sparse** (0), **ideal** (1) or **overgrown** (2),
  read by its fullness, colour and the pips floating beneath it.
- Trimming thins the pad one step and grows every joined neighbour
  one step. A neighbour already overgrown **absorbs** the vigor and
  grows no further — that waste is a tool. A sparse pad cannot be
  trimmed; the refusal is named and free.
- Hovering a pad names it and lights the neighbours a cut would
  feed. Nothing ever suggests which pad to choose.
- Win by bringing every pad to ideal inside the cut budget.
  Rank **S** at par, **A** within two cuts of par, **B** inside the
  budget. Best ranks are stamped on the scroll.
- **Shift+R** twice begins the tree anew (a shifted repot can never reset a run), **P** rests the shears (pause),
  **M** mutes, **Esc** returns to the hanging scroll.
- Three systems wake as the scroll deepens. The **copper wire**
  (from VII) rings one branch join: press **B** and click a pad to
  bend that join to it instead — vigor flows the new way, a bend is
  not a cut, and each tree grants two. The **turning season** (from
  VIII) grows the sunniest pad every fifth cut; the HUD chip counts
  down to the turning. The **shallow roots** (from IX) strain
  whenever an ideal pad is trimmed; at zero health ideal pads
  refuse the shears until you **repot** (**R**), restoring the
  roots for a cut. X–XII combine all three.

## The trees

| Tree | Name | Pads | Par | Budget | Lesson |
|------|------|------|-----|--------|--------|
| I | First Shears | 5 | 3 | 7 | Trim, feed, absorb |
| II | The Guarded Heart | 7 | 7 | 11 | Full crowns guard a sparse heart |
| III | The Whole Silhouette | 9 | 8 | 12 | Read the branch joins |
| IV | The Cedar Bench | 7 | 6 | 10 | A resting tree; the wire is only a sign |
| V | Copper Wire, Coiled | 9 | 9 | 13 | Full crowns at both ends of the fork |
| VI | Before the Turning | 9 | 8 | 12 | Three arms drink from one sparse heart |
| VII | The Wired Branch | 8 | 6 | 10 | The copper wire wakes: bend the join |
| VIII | The Turning Season | 9 | 8 | 12 | The season wakes: fifth-cut sun |
| IX | Roots in Shallow Clay | 9 | 8 | 12 | The roots wake: strain and repot |
| X | Wire and Weather | 9 | 9 | 13 | All three on a zigzag cascade |
| XI | The Repotting | 9 | 8 | 12 | Plan the repot before it is forced |
| XII | The Master's Tree | 9 | 10 | 14 | Two bends, roots at health 2 |

All twelve trees stand open on the scroll. On IV–VI the sleeping
systems show as inert signs — copper rings on a join, a low sun
behind the crown, roots gripping the pot rim — each named in the
HUD as a sign only. From VII they bind, one at a time, and every
live system is load-bearing by ablation: solve with the wire
removed and VII–XII all cost more cuts (or cannot be shaped at
par+1 at all); solve without the season and VIII–XII pars all
change; solve without the roots and IX–XII each get a cut
cheaper, because the certified line must spend a cut repotting.

Every tree is solver-certified: an exact solver over (densities,
wire partner, bends left, cuts modulo the season, root health)
proves the par, and bot harnesses prove that greedy
trim-the-fullest play fails II–XII and random play (random trims,
occasional random bends and repots) wins at most 0.7% on any tree
from II on, and 0.0–0.1% on VII–XII, over 2000 seeded trials.

## Tech

- Three.js 0.160.0 via unpkg import map, no build step, static files.
- `physics.js` is a pure deterministic sim (no DOM, no randomness):
  densities, branch graph, trimming, wire bends, season, roots,
  ranks and the exact solver (with ablation switches).
- `game.js` renders the authored bench — curved bark-textured trunk,
  layered foliage pads, celadon pot, cedar bench and tools, shoji
  garden backdrop — with ACES tone mapping, soft shadows, drifting
  pollen and petals, falling leaf clippings and WebAudio shears,
  rustle and birdsong. Settings (shake, flashing, volume) persist.
- Desktop-first; portrait stays playable. Deep links for playtests:
  `?level=N` starts tree N, `?unlock=1` is accepted.

## Tests

```sh
npm test              # smoke + bot + tail-check
npm run smoke         # pure-sim rules, solver pars, sealed helpers
npm run bot           # solver / random / greedy / no-input metrics
npm run tail-check    # shipped files, version strings, identity
npm run render-check  # headless Chromium: menu, play, win, fail,
                      # tree III, portrait and wide screenshots
npm run serve         # local server on port 8997
```

## Version

v0.5.0 — M5: the PEAK graphics and menu pass — needle-textured
pads with olive-gold tips instead of a gold cap, layered garden
pines, one sun, crackle-glaze celadon with a maker's seal,
image-based morning light, compact HUD scroll. M4 unsealed the
depth systems (wire VII, season VIII, roots IX, combined
X–XII, each load-bearing by solver ablation). See
`docs/DEVLOG.md`.

MIT licensed. Built by Iggy for Nam under the GitHub account
namdev-muse; game #77 in the rolling sprint series.
