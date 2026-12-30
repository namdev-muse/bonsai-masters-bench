# Devlog — The Bonsai Master's Bench

## v0.2.0 — M2, six trees and sleeping signs (2026-12-31)

The bench grows to six trees, sawtooth-paced after the
silhouette: IV The Cedar Bench rests (7 pads, par 6), V Copper
Wire, Coiled spikes (9 pads, par 9, full crowns at both ends of
the fork), VI Before the Turning settles (9 pads, par 8, three
arms drinking from one sparse heart). All solver-certified;
random legal trimming wins 0.5% / 0.8% / 0.4% over 2000 seeded
trials and greedy trim-the-fullest fails all three.

- The three sleeping systems now show as inert signs, each
  owned and named in the HUD: copper rings wound round a branch
  join on IV/V (the bend the wire will one day make), a low sun
  disc behind the crown on V/VI (the turning season), thick
  roots gripping over the pot rim on VI (shallow roots). None
  of them changes a rule yet — they wake in VII/VIII/IX.
- Readability from the M1 live playtest: overgrown pads now
  carry gold-olive outer tips against ideal ink-pine, an
  absorbing pad flashes gold as the vigor lands, and the hover
  note names the pad number and its number key.

## v0.1.0 — M1 core (2026-12-30)

First shears. The bench opens with three solver-certified trees and
one readable verb: **trim a foliage pad**. The trimmed pad thins by
one density step (sparse / ideal / overgrown) and every pad joined
to it by a branch grows by one — vigor is redirected, never removed.
An overgrown neighbour absorbs the vigor without growing, which
turns waste into a tool; a sparse pad refuses the shears by name,
for free.

- Trees I–III (5, 7 and 9 pads; par 3 / 7 / 8; budgets 7 / 11 / 12),
  each certified by an exact BFS solver over the density tuple.
  Bot metrics over 2000 seeded trials: random legal trimming wins
  13.4% on the teaching tree, 0.1% on II and 0.3% on III; greedy
  trim-the-fullest fails all three; no-input fails everywhere.
- Three depth systems sealed as "?" chips with pure helpers bound
  and smoke-tested: copper wire (VII, swap a branch join), turning
  season (VIII, sunniest pads grow every fifth cut) and shallow
  roots (IX, ideal trims stress roots, repotting restores).
- Authored 3D bench: curved bark trunk with root flare and deadwood
  jin, layered two-green foliage pads whose fullness and colour read
  density at a glance, density pips, branch-join twigs that light
  vermilion on hover, celadon pot with moss and accent stones,
  cedar bench with resting shears, coiled copper wire, water bowl
  and brush, shoji garden backdrop, stone lantern, bamboo fence,
  gravel and stepping stones. ACES tone mapping, soft shadows,
  drifting pollen, falling petals, leaf clippings on every cut.
- Hanging-scroll UI: rice-paper scroll with cedar rollers beside
  the live tree, brush title, vermilion rank seal, sealed tree
  entries IV–XII, settings for shake / flashing / volume persisted.
- WebAudio: snip and rustle on the cut, named-denial thud, pentatonic
  seal chime, ambient birdsong. No oracle anywhere: hover names a
  pad and lights what a cut would feed, never what to choose.
