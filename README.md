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

Trees VII–XII stand sealed on the scroll. On IV–VI the sleeping
systems show as inert signs — copper rings on a join, a low sun
behind the crown, roots gripping the pot rim — each named in the
HUD, none of them binding yet. Three systems sleep under
wax seals and wake in later milestones: the **copper wire** (VII —
wiring a pad swaps one branch join to another pad), the **turning
season** (VIII — every fifth cut the sunniest pads grow) and the
**shallow roots** (IX — trimming ideal pads stresses the roots,
repotting restores them). X–XII combine them.

Every tree is solver-certified: an exact breadth-first solver over
the density tuple proves the par, and bot harnesses prove that
greedy trim-the-fullest play and random trimming fail the later
trees (random wins 0.1% on II, 0.3% on III, 0.5% on IV, 0.8% on V
and 0.4% on VI over 2000 seeded trials).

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

v0.2.0 — M2: six solver-certified trees (IV–VI added, sawtooth
par 6 / 9 / 8), inert depth-system signs on IV–VI, gold-tipped
overgrown pads and an absorb flash for readability. See
`docs/DEVLOG.md`.

MIT licensed. Built by Iggy for Nam under the GitHub account
namdev-muse; game #77 in the rolling sprint series.
