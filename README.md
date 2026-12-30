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
- **Shift+R** begins the tree anew, **P** rests the shears (pause),
  **M** mutes, **Esc** returns to the hanging scroll.

## The trees

| Tree | Name | Pads | Par | Budget | Lesson |
|------|------|------|-----|--------|--------|
| I | First Shears | 5 | 3 | 7 | Trim, feed, absorb |
| II | The Guarded Heart | 7 | 7 | 11 | Full crowns guard a sparse heart |
| III | The Whole Silhouette | 9 | 8 | 12 | Read the branch joins |
| IV | The Cedar Bench | 7 | 6 | 10 | A resting tree; the wire is only a sign |
| V | Copper Wire, Coiled | 9 | 9 | 13 | Full crowns at both ends of the fork |
| VI | Before the Turning | 9 | 8 | 12 | Three arms drink from one sparse heart |
| VII | The Wired Branch | 8 | 6 | 10 | Two crowns joined by one wired branch |
| VIII | The Turning Season | 9 | 9 | 13 | Full east fork, starving west arm |
| IX | Roots in Shallow Clay | 9 | 8 | 12 | Two forks, one thin bridge |
| X | Wire and Weather | 9 | 10 | 14 | A zigzag cascade, vigor walks step by step |
| XI | The Repotting | 9 | 9 | 13 | Full west fork, starving east crown |
| XII | The Master's Tree | 9 | 11 | 15 | The final silhouette |

All twelve trees stand open on the scroll. On IV–XII the sleeping
systems show as inert signs — copper rings on a join, a low sun
behind the crown, roots gripping the pot rim — each named in the
HUD as a sign only, none of them binding yet. Three systems sleep
under wax seals and wake in a later milestone: the **copper wire**
(from VII — wiring a pad swaps one branch join to another pad),
the **turning season** (from VIII — every fifth cut the sunniest
pads grow) and the **shallow roots** (from IX — trimming ideal
pads stresses the roots, repotting restores them).

Every tree is solver-certified: an exact breadth-first solver over
the density tuple proves the par, and bot harnesses prove that
greedy trim-the-fullest play and random trimming fail the later
trees (random wins at most 0.8% on any tree from II on, and 0.0–0.4%
on VII–XII, over 2000 seeded trials).

## Tech

- Three.js 0.160.0 via unpkg import map, no build step, static files.
- `physics.js` is a pure deterministic sim (no DOM, no randomness):
  densities, branch graph, trimming, ranks, the exact solver and
  the sealed depth-system helpers.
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

v0.3.0 — M3: all twelve trees open (VII–XII added, sawtooth par
6 / 9 / 8 / 10 / 9 to the par-11 climax), inert depth-system signs
named on every later tree, camera framing for tall trees. See
`docs/DEVLOG.md`.

MIT licensed. Built by Iggy for Nam under the GitHub account
namdev-muse; game #77 in the rolling sprint series.
