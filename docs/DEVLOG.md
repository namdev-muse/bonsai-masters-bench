# Devlog — The Bonsai Master's Bench

## v1.0.0 — release (2026-12-31)

Release-only bump from the playtested v0.5.0 build — no gameplay,
feel or UI changes. The sprint closes with all six milestones
done: core trim-and-feed verb (M1), six trees (M2), the full
scroll of twelve with a baseline scorecard (M3), the wire /
season / roots depth systems unsealed and ablation-proven (M4),
the PEAK graphics and menu pass (M5, visual scorecard average
2.6, no category below 2), and this release gate (M6) after a
final live playthrough of The Master's Tree. Random play wins
at most 0.7% on any tree from II on (0.0–0.1% on VII–XII);
greedy trim-the-fullest fails every tree; the solver line wins
at par, rank S, on all twelve.

## v0.5.0 — M5, the PEAK pass (2026-12-31)

No new rules; the bench itself is the work. Against the M3
scorecard's named weak categories:

- **Hero pads** wear a pine-needle speckle texture and sit
  further apart (density scale 0.58 / 0.97 / 1.22); the
  overgrown marker is now small olive-gold needle tips, not
  the gold cap that swallowed whole pads.
- **World**: the painted shoji sun is gone — the season's low
  sun is the only disc — painted garden pines are needle
  clusters instead of flat ellipses, and the 3D garden pines
  are layered tiers on branch arms.
- **Materials**: the celadon pot is crackle-glazed
  (crazed network, drip streaks, clearcoat) with an incised
  band, a vermilion maker's seal and a contact shadow.
- **Lighting**: image-based morning light (RoomEnvironment
  IBL, per-material intensity so the shoji stays paper), a
  lantern practical, a cool garden fill, softer shadows and
  a morning vignette.
- **UI**: the HUD scroll compacts at desktop heights, wide
  trees slide further right so west pads and the focus ring
  clear the scroll at 1280x720, tree entries settle onto the
  menu scroll one by one, and floaters are larger.
- **Readability fixes from the M4 playtest**: the roots chip
  names "health N of 6", and Shift+R now needs a confirming
  second press — a shifted repot can never reset a run.

## v0.4.0 — M4, the systems wake (2026-12-31)

The wax seals come off. The **copper wire** wakes in VII The
Wired Branch: the ringed join can be bent to another pad (B,
then click a pad; two bends per tree, a bend is not a cut), so
where vigor may flow becomes part of the route — bend the west
crown away from the east crown and the whole tree reshapes. The
**turning season** wakes in VIII: every fifth cut the sunniest
pad grows in the sun, the HUD chip counts down to the turning,
and no system fires on the cut that balances the tree. The
**shallow roots** wake in IX: trimming an ideal pad strains
them, at zero health ideal pads refuse the shears by name, and
repotting (R) restores three health for a cut. X–XII combine
all three; XII starts with roots at health 2.

- VII–XII were re-designed under the binding rules by solver
  search and re-certified: par 6 / 8 / 8 / 9 / 8 / 10, budgets
  par+4. Every live system is load-bearing by ablation — no-wire
  pars exceed par+1 on all six, no-season pars differ on
  VIII–XII (6 / 7 / 8 / >9 / 9 against 8 / 8 / 9 / 8 / 10),
  no-roots pars drop a cut on IX–XII because the certified line
  must repot. Random play wins 0.0–0.1% on VII–XII; greedy
  trim-the-fullest fails all six.
- Each system owns its readout: live chips show bends left, cuts
  to the turning and root-health pips; bends, turnings, root
  strain, roots-spent denials and repots are all named as they
  happen, and the copper rings travel with the bent join.

## v0.3.0 — M3, the full scroll of twelve (2026-12-31)

The scroll unrolls to all twelve trees. VII The Wired Branch
rests (8 pads, par 6, two crowns joined by one wired branch),
VIII The Turning Season spikes (par 9), IX Roots in Shallow Clay
settles (par 8, two forks and a thin bridge), X Wire and Weather
climbs a zigzag cascade (par 10), XI The Repotting holds (par 9)
and XII The Master's Tree closes the scroll at par 11. Every tree
is solver-certified; over 2000 seeded trials random legal trimming
wins 0.4% / 0.0% / 0.2% / 0.1% / 0.3% / 0.2% on VII–XII and greedy
trim-the-fullest fails all six.

- The sleeping systems now sign every later tree, each chip
  saying plainly that it is a sign only and still sealed: copper
  rings wound round a named join (the join is data now, per
  tree), a low sun behind the crown, roots gripping the pot rim.
  They wake in the next milestone.
- Tall trees frame whole: the camera lifts its look target and
  eases back as the apex rises, fixing the clipped apex seen on
  VI. The twelve-entry scroll is compacted so settings stay
  reachable.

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
