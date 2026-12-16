<!-- Converted from the Knitting pattern format spec artifact (docs/spec.html). spec.html is the source; regenerate rather than hand-edit. -->

# Knitting pattern format

Draft, version 11. A low-level JSON description of how to make knitted fabric. Current scope: flat pieces, including colorwork, slipped stitches and short rows, joined by picking up stitches and seams, in one or more sizes, with counts that can be computed from a gauge and size measurements.

## 1. Principles

- Operations are explicit; nothing relies on knowing named fabrics.
- Stitches are listed in the order worked, as seen by the knitter.
- Charts, instructions, 3D views and machine output are derived.
- Explicit over concise, for anything not already determined. Verbosity is acceptable when it removes ambiguity or hidden knowledge; patterns are small, so size is not a concern. What follows from the rest of the data (row sides, turning at the end of each row) is derived rather than restated.
- No free-form metadata. Data with a known use gets its own property (the pattern's label and description, a yarn's color, the label of a piece or segment); anything else, such as notes, is not stored.

## 2. Top level

| Field | Meaning |
|---|---|
| `version` | Format version |
| `slug` | Optional pattern slug |
| `label` | Optional pattern label |
| `description` | Optional short description of the pattern |
| `sizes` | Optional list of sizes, each with a `slug` and an optional `label`. See Sizes |
| `gauges` | Optional list of gauges. See Gauges, measurements and formulas |
| `measurements` | Optional list of measurements each size gives |
| `formulas` | Optional list of named expressions for computing counts |
| `construction` | `flat` |
| `first_row` | Optional, `rs` (default) or `ws`: the side of a piece's first row after its cast on or pick up. A piece may override it |
| `yarns` | List of yarns, each with a `slug`, an optional `label`, and an optional `color` used to draw it |
| `operations` | List of operations, each with a `slug`, an optional `label`, and its `motions`. Stitch entries refer to operations by slug |
| `pieces` | Ordered list of pieces, worked first to last |
| `seam_methods` | Optional list of ways to sew a seam, each with a `slug`, an optional `label`, and how it passes through side edges (`row_ends`) and cast on or bound-off edges (`stitch_edges`) |
| `finishing` | Optional list of seams, done after all pieces |

A `slug` is lowercase ASCII letters and digits, in groups separated by `-`, such as `left-shoulder`. Tools and references use slugs. A `label` is any text, for people, such as `Left shoulder`. The pattern, pieces and segments may each have both; pieces must have a slug. Sizes, yarns and operations are lists of objects with a slug and an optional label. Motion names inside operations, such as `knit_held`, are fixed vocabulary of this spec, not slugs. Ring markers, removable markers and holders are defined where they are placed (`pm`, `clip`, `hold`). The rule throughout: an object `{"slug": ..., "label": ...}` defines a named thing, and a bare slug string refers to one (`sm`, `rm`, `resume`, `join`, `from`, `to`, `piece`, and `operation` and `yarn` in an operation entry).

## 3. Segments and rows

Sides are computed: work is turned after every row, including short rows, so rows alternate, and the cast on row is the opposite side of `first_row`. Side only decides which face is drawn as the right side. Add `side` to a row where a phase mistake matters, such as the first row of a segment after an odd number of rows.

Segment types are `cast_on`, `pick_up`, `pattern` and `bind_off`. Each has a `rows` list, a `gauge` when it is a pattern segment in a pattern with gauges, and optionally a `slug` (unique within its piece) and a `label`, which tools use to title the segment in charts, messages and written instructions. Row counts are derived per piece; cast on, pick up and bind off rows are not counted as pattern rows. The type tells tools how to present rows; the knitting comes from the rows themselves.

| Row entry | Meaning |
|---|---|
| `stitches` | Work one row, then turn |
| `short: true` (optional, on a row) | End the row with loops still on the left needle, then turn. Those loops wait on the other needle, after the new work, until a later row reaches them |
| `side` (optional, on a row) | Assert the row's side, `rs` or `ws`. Checked, never changes the knitting |
| `repeat, times` | Repeat a list of row entries; may be nested |
| `join` / `cut` | Make a yarn active or inactive, between rows. Does not turn |

### Row repeat times

| Form | Meaning |
|---|---|
| `9` | Exactly 9 times |
| `{"until_stitches": 60}` | Repeat whole iterations until 60 live stitches; checked before each iteration |

## 4. Sizes

A pattern may describe several sizes at once, the way printed patterns give counts as 88 (96, 104). Every size has the same pieces, segments, rows and seams; only counts differ.

- `sizes` lists the sizes, for example `[{"slug": "s", "label": "S"}, {"slug": "m", "label": "M"}]`. Size slugs are chosen by the pattern; any slug works. Without `sizes` the pattern has one size.
- Each size may give `measurements`, one for each measurement the pattern defines (see Gauges, measurements and formulas). Ease is included in these measurements.

### Counts

Every count is written in one of three ways, which can be combined:

| Form | Example | Meaning |
|---|---|---|
| A number | `13` | The same for every size |
| Per size | `{"per_size": {"s": 21, "m": 25, "l": 29}}` | An explicit count for every size slug, and no others |
| A formula | `{"subtract": [{"formula": "cast-on"}, 1]}` | An expression, computed for each size |

- `per_size` is itself an expression, so it can sit inside a formula, and its entries can be formulas. Size slugs only ever appear inside `per_size`, so they can never be confused with expression names.
- Counts are: stitch and row repeat `times`, `until_remaining`, `before`, `until_stitches`, `hold` and `pick_up` stitches. A count must come out as a whole number, 0 or more.
- A count of 0 drops an item for that size; there are no size-only entries. For example, an extra decrease only in size L is a repeat that runs 0 (0, 1) times.
- Shaping every Nth row is a nested repeat: the decrease row, then the plain rows between, with per-size counts. Decreasing every 4th (4th, 6th) row, 3 (5, 4) times:

```json
{"repeat": [{"stitches": [{"operation": "k", "yarn": "mc"}, {"operation": "ssk", "yarn": "mc"}, {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 3}}, {"operation": "k2tog", "yarn": "mc"}, {"operation": "k", "yarn": "mc"}]}, {"stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]}, {"repeat": [{"stitches": [{"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 0}}]}, {"stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]}], "times": {"per_size": {"s": 1, "m": 1, "l": 2}}}], "times": {"per_size": {"s": 3, "m": 5, "l": 4}}}
```

- Each size is run and validated on its own; one failing size makes the pattern invalid. A row's optional `side` must hold in every size.
- Removable markers, seams and pick-ups refer to slugs, so they hold in every size.

## 5. Gauges, measurements and formulas

Patterns are always written in stitch and row counts. Measurements appear only as a gauge and as size measurements, the reference for what size to make; formulas turn them into counts. Patterns without a gauge, measurements or formulas remain valid.

### Lengths

Every length carries its unit: `{"value": 10, "unit": "cm"}`, with units `mm`, `cm` or `in`. A pattern may mix units; arithmetic converts between them.

### Gauges

`gauges` lists each gauge the pattern uses, as measured on a swatch:

```json
{"slug": "stockinette", "label": "Stockinette, blocked", "needle": {"metric": {"value": 4, "unit": "mm"}, "us": "6"}, "stitches": 22, "width": {"value": 4, "unit": "in"}, "rows": 30, "height": {"value": 4, "unit": "in"}}
```

- `stitches` were counted across `width`, and `rows` up `height`: the area measured, whatever the swatch's overall size.
- `needle` gives the needle used: a `metric` length, a `us` size from the standard list (0000 to 50), or both. The two are not checked against each other.
- Each pattern segment names the gauge it is knit at, `"gauge": "stockinette"`, when the pattern has gauges. Cast on, pick up and bind off segments may omit it.

### Measurements

`measurements` lists what each size is measured by, as `{slug, label}`. Every size then gives each one as a length:

```json
{"slug": "m", "label": "M", "measurements": {"width": {"value": 18, "unit": "cm"}, "length": {"value": 14, "unit": "cm"}}}
```

### Formulas

`formulas` lists named expressions, as `{slug, label, expression}`. Counts and other formulas refer to them with `{"formula": slug}`. Expressions are JSON trees, meant for tools rather than hand writing:

| Expression | Meaning |
|---|---|
| `4` | A number |
| `{"per_size": {...}}` | The current size's entry |
| `{"formula": "cast-on"}` | Another formula's result |
| `{"measurement": "width"}` | The current size's measurement, a length |
| `{"gauge": "stockinette", "of": "stitches"}` | A gauge's stitches or rows (counts), or width or height (lengths) |
| `{"add": [a, b, ...]}`, `{"subtract": [a, b, ...]}` | Sum; first minus the rest. All terms must be lengths, or all counts |
| `{"multiply": [a, b, ...]}`, `{"divide": [a, b]}` | Product; quotient. Units combine: a length divided by a length is a count |
| `{"round": x, "to": 4, "direction": "nearest"}` | Round a count to a multiple of `to`; `direction` is nearest, up or down. Rounding is never implicit |

Stitches to cast on for the width at stockinette gauge, rounded to a multiple of 4, plus 2 for 2x2 rib:

```json
{"slug": "cast-on", "expression": {"add": [{"round": {"divide": [{"multiply": [{"measurement": "width"}, {"gauge": "stockinette", "of": "stitches"}]}, {"gauge": "stockinette", "of": "width"}]}, "to": 4, "direction": "nearest"}, 2]}}
```

## 6. Pieces, edges and finishing

- A piece has a unique `slug`, which edge stretches refer to, an optional `label`, an optional `first_row`, and `segments`. Sides restart with each piece.
- A piece's first row must make its loops: by casting on, by picking up from an earlier piece, or by resuming a holder. Work may stop and restart within a piece, for example binding off one shoulder, then joining yarn and resuming the other.
- A piece ends with nothing live on the needles: every loop is bound off or on a holder. Every holder must be empty by the end of the pattern.

### Edges

Edges are derived by running the piece, not stored. Each edge is a list of points.

| Edge | Points |
|---|---|
| `bottom` | Loops made by cast on and pick up rows, left to right from the right side |
| `top` | Loops bound off in bind off segments, left to right |
| `left`, `right` | Row ends on that side, from the right side, in the order the rows were worked. A short row's turn and the start of the row after it are inside the fabric, so they are not edge points. Stitches bound off at the start of a pattern row (a stepped armhole) belong to that row's end |

An edge stretch gives a piece slug, an edge, and optionally removable markers to start and end at:

```json
{"piece": "back", "edge": "top", "from": "neck-end", "to": "neck-start", "reversed": false}
```

- `from` and `to` are inclusive. On a side edge a marker selects its row; on the top or bottom, its position left to right.
- Leaving out `from` or `to` runs to that end of the edge.
- `reversed` walks the stretch the other way, for matching mirrored edges.

### Seams

Each `finishing` entry joins two edge stretches with a seam method and a yarn. Points are matched evenly from the start of each stretch, so stretches of different lengths ease into each other.

```json
{"seam": [{"piece": "back", "edge": "left", "to": "underarm"}, {"piece": "front", "edge": "right", "to": "underarm"}], "method": "mattress", "yarn": "mc"}
```

A seam method says what the sewing yarn passes under on each kind of edge. The sewing yarn alternates between the two stretches, one matched point at a time, and is pulled snug so the edges meet. Only mattress stitch is defined for now:

```json
{"slug": "mattress", "label": "Mattress stitch", "row_ends": {"under": "bar", "inset": 1}, "stitch_edges": {"under": "stitch", "inset": 1}}
```

- `row_ends` (side edges): pass under the running bar between the stitch `inset` from the edge and the next one in. With inset 1, that is the bar between the first and second stitch.
- `stitch_edges` (cast on and bound-off edges): pass under both legs of the stitch `inset` rows in from the edge.
- How many bars or stitches each pass takes follows from the point matching.

## 7. Stitch entries

| Entry | Meaning |
|---|---|
| `{"operation": "k", "yarn": "mc"}` | Work the operation k with yarn mc. `yarn` is required exactly when the operation draws, cuts or holds yarn |
| `{"operation": "pso"}` | An operation that uses no yarn |
| `repeat, times` | Repeat a sequence of stitch entries |
| `{"pm": {"slug": "a", "label": "Center"}}` | Place a ring marker on the needle, defining it |
| `{"sm": "a"}` / `{"rm": "a"}` | Slip or remove the ring marker a, which must be next on the needle |
| `{"clip": {"slug": "underarm", "label": "Underarm"}}` | Clip a removable marker into the stitch just made in this row. Never slipped or removed; `sm` and `rm` apply only to ring markers. It stays in the fabric and names a point for edges to refer to |
| `{"hold": {"slug": "neck", "label": "Neck"}, "stitches": 5}` | Move stitches from the left needle to a named holder, unworked. `stitches` takes the same forms as a stitch repeat's `times`: a count, a per-size count, `until_remaining` or `until_marker`. What the holder physically is (waste yarn, a stitch holder, a spare needle) is not specified |
| `{"resume": "neck"}` | Put a holder's loops back on the left needle, to be worked next. They come back in working order if resumed on the side they were held on, reversed otherwise |
| `{"pick_up": edge stretch, "with": {"operation": "pick-up-knit", "yarn": "mc"}, "stitches": 7}` | Make loops through points of an earlier piece's edge, spread evenly over the stretch, each with the given operation |
| `{"catch": "c1"}` | Bring an active yarn here and trap it behind the next stitch |

### Stitch repeat times

| Form | Stops when |
|---|---|
| `10` | Done 10 times |
| `{"until_remaining": 1}` | 1 loop is left on the left needle |
| `{"until_marker": "b"}` | Marker b is next |
| `{"until_marker": "b", "before": 2}` | 2 loops remain before marker b. Stopping after a marker is written with an explicit `sm` and the stitches past it |

## 8. Yarns and colorwork

- An operation takes a yarn if any motion draws or cuts yarn, or holds it with `yarn_held`. All its motions use that yarn, including both ends in a long tail cast on.
- Every yarn is joined before use, including the first. `cut_yarn` inside an operation also makes it inactive.
- An active yarn that skips stitches floats on the wrong side.
- A yarn stays where it was last used or caught. A catch before the last stitch delivers it to that edge. Catches are optional; short floats need none. Catches also wrap yarns up an edge.
- Using a yarn from the far side is allowed and leaves a long float. Tools may warn.
- A slip with `yarn_held` leaves the operation's yarn as a strand across the slipped loop on that face (front or back as the knitter sees it). The slipped loop stays live and is worked on a later row.

### Carrying a yarn back on wrong-side rows

```json
{"type": "pattern", "rows": [{"join": "c1"}, {"repeat": [{"stitches": [{"repeat": [{"operation": "k", "yarn": "c1"}, {"operation": "k", "yarn": "mc"}, {"operation": "k", "yarn": "mc"}, {"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 2}}, {"operation": "k", "yarn": "mc"}, {"operation": "k", "yarn": "mc"}]}, {"stitches": [{"repeat": [{"catch": "c1"}, {"operation": "p", "yarn": "mc"}, {"operation": "p", "yarn": "mc"}, {"operation": "p", "yarn": "mc"}, {"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 2}}, {"operation": "p", "yarn": "mc"}, {"catch": "c1"}, {"operation": "p", "yarn": "mc"}]}], "times": 4}, {"cut": "c1"}]}
```

## 9. Needle model

- Each needle is an ordered list of loops and markers, indexed from the tip.
- Front means toward the knitter. Mount is the leg in front: right (standard) or left.
- Ring markers persist across rows and segments and move only by sm. Removable markers are attached to a stitch, not the needle.
- Holders are named, shared by all pieces, and hold loops off the needle until resumed.
- Turning swaps the needles. Loops a short row left unworked move with their needle, so the next row's new loops are placed in front of them.

## 10. Motions

| Motion | Effect | Left | Right |
|---|---|---|---|
| knit n, through leg | Draw a new loop back to front through the next n loops; drop them | -n | +1 |
| purl n, through leg | As knit, drawn front to back | -n | +1 |
| slip, as knitwise, yarn_held front or back | Move next loop across; mount becomes left; with yarn_held, the yarn passes the loop on that face | -1 | +1 |
| slip, as purlwise, yarn_held front or back | Move next loop across; mount unchanged; with yarn_held, the yarn passes the loop on that face | -1 | +1 |
| return_to_left n | Move n loops from the right needle back, mount unchanged (used inside one operation, as in ssk) | +n | -n |
| yarn_over | Lay the working yarn over the right needle | 0 | +1 |
| lift_strand from back | Put the running strand on the left needle, mount left | +1 | 0 |
| lift_strand from front | Same, mount right | +1 | 0 |
| slip_knot | Start the first loop on empty needles | 0 | +1 |
| form_loop yarn on thumb | Hold a new loop of that yarn off the needles | 0 | 0 |
| knit_held with yarn | Draw a loop of that yarn through the held loop onto the needle; tighten the held loop below | 0 | +1 |
| pass_over | Pass the loop behind the first right loop over it and off | 0 | -1 |
| cut_yarn | Cut the working yarn, leaving a tail | 0 | 0 |
| pull_through | Draw the tail through the last loop on the right needle | 0 | -1 |
| pick_up | Draw a loop of the working yarn through the current edge point, toward the knitter, onto the right needle. Only inside a pick_up item | 0 | +1 |

Stitch counts are derived from motions. Knit, purl and knit_held make right-mounted loops. Working through the left-mounted leg position twists the old loop.

## 11. Operation library

The operations supported for now. Shaping is kept to one left-leaning and one right-leaning increase (`m1l`, `m1r`) and decrease (`ssk`, `k2tog`). Add the ones a pattern uses to its operations list.

### Basic

| Slug | Label | Motions |
|---|---|---|
| `k` | Knit | `[{"do": "knit", "loops": 1, "through": "front"}]` |
| `p` | Purl | `[{"do": "purl", "loops": 1, "through": "front"}]` |
| `m1r` | Make one right | `[{"do": "lift_strand", "from": "back"}, {"do": "knit", "loops": 1, "through": "front"}]` |
| `m1l` | Make one left | `[{"do": "lift_strand", "from": "front"}, {"do": "knit", "loops": 1, "through": "back"}]` |
| `k2tog` | Knit two together | `[{"do": "knit", "loops": 2, "through": "front"}]` |
| `ssk` | Slip, slip, knit | `[{"do": "slip", "as": "knitwise"}, {"do": "slip", "as": "knitwise"}, {"do": "return_to_left", "loops": 2}, {"do": "knit", "loops": 2, "through": "back"}]` |
| `pso` | Pass over | `[{"do": "pass_over"}]` |
| `slip-knot` | Slip knot | `[{"do": "slip_knot"}]` |
| `long-tail` | Long tail cast on | `[{"do": "form_loop", "yarn": "tail", "on": "thumb"}, {"do": "knit_held", "yarn": "working"}]` |
| `fasten-off` | Fasten off | `[{"do": "cut_yarn"}, {"do": "pull_through"}]` |

### Slip

| Slug | Label | Motions |
|---|---|---|
| `sl1wyib` | Slip one with yarn in back | `[{"do": "slip", "as": "purlwise", "yarn_held": "back"}]` |
| `sl1wyif` | Slip one with yarn in front | `[{"do": "slip", "as": "purlwise", "yarn_held": "front"}]` |

### Pick up

| Slug | Label | Motions |
|---|---|---|
| `pick-up-knit` | Pick up and knit | `[{"do": "pick_up"}]` |

### Short rows

| Slug | Label | Motions |
|---|---|---|
| `ds` | Double stitch | `[{"do": "slip", "as": "purlwise", "yarn_held": "front"}, {"do": "yarn_over"}]` |

### Cast on (the only method for now)

Long tail

```json
[{"join": "mc"}, {"stitches": [{"operation": "slip-knot", "yarn": "mc"}, {"repeat": [{"operation": "long-tail", "yarn": "mc"}], "times": 41}]}]
```

### Bind off rows

Standard, after a wrong-side row

```json
[{"stitches": [{"operation": "k", "yarn": "mc"}, {"repeat": [{"operation": "k", "yarn": "mc"}, {"operation": "pso"}], "times": {"until_remaining": 0}}, {"operation": "fasten-off", "yarn": "mc"}]}]
```

Standard, after a right-side row

```json
[{"stitches": [{"operation": "p", "yarn": "mc"}, {"repeat": [{"operation": "p", "yarn": "mc"}, {"operation": "pso"}], "times": {"until_remaining": 0}}, {"operation": "fasten-off", "yarn": "mc"}]}]
```

## 12. Validation

Only errors where the file cannot be carried out or breaks a structural rule.

| Area | Error |
|---|---|
| Structure | No pieces; a piece without a slug; any slug that is not valid (pattern, piece, segment, size, yarn, operation, marker or holder); duplicate piece slugs, or duplicate segment slugs within a piece; a label or description that is not text; unknown segment type, row entry or stitch entry |
| Pieces | A piece ends with live loops or ring markers on the needle; loops left on a holder at the end |
| Names | Undefined operation, motion or yarn |
| Sides | A row's optional side does not match its computed side; first_row is not rs or ws |
| Loops | A motion lacks the loops it needs; held loop left over; no strand to lift |
| Rows | Anything left unworked on the left needle, unless the row is short; a short row that leaves no loops |
| Repeats | Stitch repeat not ending on a whole sequence or making no progress; row repeat iteration not getting closer to until_stitches |
| Markers | A pm, clip or hold whose value is not a {slug, label} object, or with label beside it instead of inside; a clip with no stitch made before it in the row, or a duplicate removable marker slug in a piece; `removable` on a `pm`; for ring markers, duplicate placement; slipping or removing a marker that is not next; target marker not ahead; working loops across a marker |
| Yarns | yarn_held other than front or back; missing or unneeded yarn on an operation; using, catching or cutting an inactive yarn; joining an active one |
| Catch | Not followed in the same row by a stitch that draws yarn (markers and other catches may sit between); that stitch uses the caught yarn |
| Holders | Holding a marker or a missing loop; holding onto a holder already in use; resuming an empty or unknown holder |
| Edges | Referring to a later or unknown piece, an unknown edge or marker, or an empty stretch; an operation that picks up used outside a pick_up item, or one that does not pick up used inside it |
| Seams | Not exactly two stretches; unknown yarn; no method, or an unknown one; a method that does not define the kind of edge a stretch is on; a seam method rule that is not under a bar (row_ends) or a stitch (stitch_edges), or whose inset is not a whole number 1 or more |
| Sizes | Size slugs not unique; per_size with no sizes declared, an unknown size, or a size missing; any error in any one size, reported with the size |
| Counts | Not a number or a known expression; not a whole number 0 or more; a length where a count is needed |
| Formulas | Unknown formula, measurement or gauge; formulas referring to each other in a circle; adding or subtracting lengths and counts together; divide without exactly two terms, or by zero; round of a length, or without to or direction |
| Gauges and measurements | A length without a value above 0 or a unit of mm, cm or in; a gauge without a needle size, with an unknown US size, or without stitches, rows, width and height; a size missing a measurement, or giving an unknown one; a pattern segment without a gauge when the pattern has gauges, or naming an unknown gauge |
| End | Active yarns left |

Not errors: misaligned patterns, long floats, yarn at the far edge, twisted stitches, holes, asymmetry.

## 13. Out of scope

### Techniques that cannot be expressed yet

| Technique | What is missing |
|---|---|
| Cables and crossed stitches | Working stitches out of order needs a holding needle (cable needle) in the needle model. |
| Wrap and turn, shadow wraps and other wrapped short rows | Turning partway through a row works, and German and yarn-over short rows can be written. Wraps need a yarn strand around a loop that is worked later, and shadow wraps need knitting into the stitch below. |
| Buttonholes worked over several stitches | Binding off mid-row works, but casting on mid-row does not, and yarn overs are not supported for now. |
| Other cast ons (cable, knitted, backward loop, German twisted, tubular, provisional) | Only long tail is supported for now. Provisional and tubular also need waste yarn. |
| Other bind offs (three-needle, I-cord, tubular, picot, sewn) | Only the standard bind off is supported. Several need a third needle or a tapestry needle. |
| Grafting (Kitchener stitch) and three-needle bind off | Joining two sets of live loops, such as from two holders, is not defined. |
| Knitting in the round (circular needles, double-pointed needles, magic loop) and steeks | Construction is flat only; every row turns. |
| I-cord | Needs sliding the work back without turning, so the same side is worked twice. |
| Intarsia | Yarns join only between rows, and a color cannot be used as several separate balls. |
| Other increases and decreases: yarn overs (and so lace), kfb, purl-side and twisted increases, p2tog, ssp, and double decreases | Removed to keep the operation set minimal: one left-leaning and one right-leaning increase and decrease. The motions they need can be added back with them. |
| Bobbles and nupps | Need turning within a small group of stitches, or many loops from one stitch then worked together on a later row. |
| Brioche and fisherman's rib | Need a slipped stitch paired with a yarn over, worked together later, or knitting into the stitch below. |
| Elongated, wrapped and dropped stitches | Extra wraps per stitch and deliberately dropping loops down the fabric are not defined. |
| Double knitting | Two layers of fabric on one needle with yarn held between them. |
| Entrelac | Needs each block joined to its neighbor as it is knit, working a picked-up or live loop together with a new stitch. |
| Beads, duplicate stitch and other embellishment | Nothing other than yarn and loops is modeled. |

### Not modeled

- Yarn properties: weight and fiber. Finished dimensions shown from counts and gauge.
- Grading a single-size pattern automatically, by inferring formulas from it: a separate tool. Helpers such as spreading decreases evenly over rows: plain arithmetic only for now.
- In-between sizes and grading rules that change across the size range. Expressions have no lengths, conditions, or min and max yet, so a pattern with per_size counts can only be made in its named sizes.
- Seam methods other than mattress stitch (whip stitch, backstitch and so on), and seam allowance.
- Float geometry, yarn dominance and tension.
- Twist direction is derived but not yet written into the spec.
- Weaving in ends and blocking.
- Machine knitting.

## 14. Design decisions

A running record of decisions made while designing the format, oldest first. Version is the format version the decision belongs to.

| # | Version | Topic | Decision | Why |
|---|---|---|---|---|
| 1 | 1 | Representation | Patterns are JSON. The format is low level: it describes how to make the fabric with explicit operations, and never relies on knowing named fabrics such as stockinette or ribbing. | So charts, written instructions, 3D views and machine formats can all be derived from one source. |
| 2 | 2 | Segments | A pattern is an ordered stack of segments. There is no separate panel size; row counts are derived from the segments. | Storing a total next to the parts that determine it would let the two disagree. |
| 3 | 3 | Segments | Cast on and bind off are segments too, so every segment has a type. The knitted type is called pattern. | One ordered list for the whole piece; new types can be added without changing existing ones. |
| 4 | 3 | Stitches | Rows list stitches as worked, in the order the knitter works them and as the knitter sees them, not as the right side looks. | The right-side appearance is a derived view. Storing what is done keeps the data explicit. |
| 5 | 3 | Metadata | Any object may have metadata (name, description, notes). Metadata never affects the knitting. | Human-friendly names without letting them carry meaning tools depend on. |
| 6 | 4 | Repeats | A row is one stitch list. Repeated parts are explicit repeat groups, and every repeat states its times. Rejected: separate start and end fields around one repeating middle. | One concept handles edges, mid-row shaping and several repeated regions. |
| 7 | 4 | Repeats | times is a stop condition: a number, until_remaining, or until_marker (with optional leaving). Rejected: counts that grow by a fixed amount each cycle (first and per_cycle). | Counts that change with shaping are worked out by running the pattern instead of being precomputed. |
| 8 | 4 | Markers | Ring markers are placed, slipped and removed explicitly with pm, sm and rm. Each must be the next item when slipped or removed. | Mistakes such as skipping a marker become detectable. |
| 9 | 4 | Operations | Operations are defined in the file as lists of hand motions. Stitch counts are derived from the motions, not declared. | One source of truth; new stitches need only a new definition. |
| 10 | 4 | Derived state | Loop ids, needle positions, mounts and the loop graph are computed by tools and never stored in pattern files. | They are fully determined by the pattern. |
| 11 | 5 | Cast on and bind off | Cast on and bind off are written as explicit rows of operations, not as named methods. | Names like long_tail assumed outside knowledge. |
| 12 | 6 | Cast on and bind off | Long tail is the only cast on, and the standard bind off (purled after a right-side row) the only bind off. Knitted, cable and backward loop cast ons and the Russian bind off were removed. | Keep the scope small until more are needed. |
| 13 | 6 | Shaping | m1r and m1l mirror each other; edge shaping uses the increase or decrease that leans with its edge (m1r or ssk near the right edge, m1l or k2tog near the left). | Checked against the structure the motions produce. |
| 14 | 7 | Yarns | Yarns are aliases in a yarns block. Every operation that draws yarn names it (k:mc). join and cut are row entries; catch traps a float. Carrying yarn is expressible but never enforced; long floats are allowed. | No hidden current-color state, so any row or repeat reads on its own. |
| 15 | 7 | Rows | rows is a list in which a repeat is one kind of entry, as in stitch lists, replacing the cycling row_repeat. Row repeats take a number or until_stitches. | One-off entries such as joining a yarn no longer need a special when field. |
| 16 | 7 | Sides | Row sides are computed: flat work turns after every row. first_row names which face is the right side. side on a row is an optional assertion that is checked but never changes the knitting. | Side was redundant; the assertion keeps a guard against phase mistakes where it matters. |
| 17 | 7 | Validation | Validators report only unambiguous errors: the file cannot be carried out, or breaks a structural rule. Misaligned patterns, holes, twists and long floats are allowed. | Patterns can be deliberately unusual. |
| 18 | 7 | Slipped stitches | slip takes an optional yarn_held (front or back). An operation that holds yarn names the yarn, so the strand across the slipped loop is explicit. | Slip-stitch and mosaic patterns depend on which face the yarn passes. |
| 19 | 7 | Short rows | A row may be marked short: it ends with loops unworked, then turns as usual. Rejected: an explicit turn item in the stitch list. Turns stay implicit at row ends; a later end field (for not turning) and a turn motion (for bobbles) are the planned extensions. | Keeps one row entry equal to one row; the flag guards against accidental leftovers. |
| 20 | 8 | Pieces | A pattern is a list of named pieces plus a finishing list. A piece starts by casting on, picking up or resuming, and ends with nothing live on the needles. Knitting in the round stays out of scope; garments usually knit in the round can be built flat and seamed. | Unlocks realistic garments with the smallest model change. |
| 21 | 8 | Edges | Piece edges are derived by running the pattern. Points on them are named with removable markers ({pm, removable: true}), clipped into a stitch. Rejected: row and stitch numbers, and a separate label concept. | Markers survive edits and sizes, and knitters already use removable markers for this. |
| 22 | 8 | Holders | hold and resume are both row items. Holders are named and shared by all pieces, and must be empty at the end. | Holding is part of a row, and resuming happens within the first row of the next part. |
| 23 | 8 | Seams and picking up | Picking up is a segment type with pick_up items. A seam joins two edge stretches with a yarn, matching points evenly. How the seam is sewn is not specified yet. | Matching edge points is enough for now. |
| 24 | 8 | Rendering | Renderers derive loop structure by running the motions. A structural form for operations (parents, pull, twist) was prototyped but not adopted; motions remain the source. | Recorded so the open question is not lost. |
| 25 | 8 | App | The chart is the main view and shows seams and pick-ups as colored borders; the separate schematic was folded into it. The 2D loops view was removed: realistic views will be 3D, and loop diagrams mostly help learn stitches, which is not the app's purpose. | The app is for designing garments. |
| 26 | 9 | Sizes | A pattern may list sizes by name. Sizes are static: every size has the same pieces, segments and seams, and only counts differ. Any count may be a number or an object with an explicit count for every size. Numbers only: no size-only entries; a count of 0 drops an item. Rejected: lists in size order, and size-only rows or segments. | Matches how printed patterns work, avoids two ways of expressing the same thing, and the count slot can later also hold formulas for grading. |
| 27 | 9 | Sizes | Every size is validated, and one failing size makes the pattern invalid. Shaping such as every 4th (4th, 6th) row is written as nested repeats with per-size counts. Rejected: a dedicated every entry. | No second representation; written-instruction export can phrase it as every Nth row. |
| 28 | 9 | Sizes | Gauge, lengths given as measurements, size-only pieces or steps, and computed counts are out of scope for now. | Patterns with static per-size stitch counts come first. |
| 29 | 10 | Metadata | No free-form metadata anywhere. Data with a known use becomes its own property: a yarn's color (used to draw it) and a segment's name (used to label charts, messages and written instructions). Pattern titles, descriptions and notes are not stored in the pattern. Supersedes the version 3 metadata decision. | Data with no defined meaning can't be used reliably, for example when exporting a pattern, so it shouldn't be stored at all. |
| 30 | 10 | Metadata | The pattern's name and description are optional top-level properties. Notes stay out. | Name and description have clear uses (listing, titles, exported instructions); notes have no defined use. |
| 31 | 10 | Ids and labels | name is split into id and label on the pattern, pieces and segments. An id is a slug (lowercase ASCII letters and digits, separated by -) for tools and references; a label is any text, for people. Pieces must have an id; everything else is optional. | Keeps references stable and machine-friendly while allowing any human-readable title. |
| 32 | 10 | Ids and labels | Every other named thing also gets a slug id and an optional label: sizes and yarns become lists of {id, label}, and ring markers, removable markers and holders are named by slug ids, with an optional label where they are placed. Size ids are not fixed by the format; any slug works. | One naming rule across the format. |
| 33 | 10 | Ids and labels | The id field is named slug, which says what it holds. | Better naming. |
| 34 | 10 | Ids and labels | Operations follow the slug rule too: operations is a list of {slug, label, motions}, and names like long_tail became long-tail. Motion names stay as they are, since they are the spec's own vocabulary rather than names a pattern chooses. | One naming rule across the format. |
| 35 | 10 | Holders | hold takes stitches instead of times: {"hold": "neck", "stitches": 5}. It accepts the same forms as a repeat's times. | Reads naturally ("hold 5 stitches"); times reads oddly for something that is not repeated. |
| 36 | 10 | Seams and picking up | pick_up takes stitches instead of times: {"pick_up": stretch, "with": "pick-up-knit:mc", "stitches": 7}. | Same reason as hold: it reads as the number of stitches picked up. |
| 37 | 10 | Repeats | leaving is renamed before: {"until_marker": "b", "before": 2}, matching pattern wording ("to 2 sts before m"). Rejected: a signed stitch_offset that could also point past the marker, since passing a ring marker must stay an explicit sm. | Clearer name without a sign, and keeps one way to pass a marker. |
| 38 | 10 | Operations | The operation set is kept to the minimum: one left-leaning and one right-leaning increase (m1l, m1r) and decrease (ssk, k2tog), the most common of each. Removed: yo, kfb, pfb, m1lp, m1rp, m1bl, p2tog, ssp, k3tog, sk2p, s2kp, and the motions only they used (backward_loop, knit or purl without dropping, slipping several loops together, passing several loops over). | Simplify to the bare minimum for now; more can be added back as needed. |
| 39 | 10 | Markers | Removable markers get their own entry, clip: {"clip": "underarm", "label": "Underarm"}, replacing pm with removable: true. pm, sm and rm are for ring markers only. Both kinds have a slug and an optional label. | Placing a removable marker is a different action from placing a ring marker; sharing pm let mistakes such as slipping a removable marker look valid. |
| 40 | 10 | Ids and labels | An object {slug, label} defines a named thing; a bare slug string refers to one. So pm, clip and hold take a definition object: {"pm": {"slug": "a", "label": "Center"}}, {"hold": {"slug": "neck"}, "stitches": 5}. sm, rm, resume, join, from, to and piece stay bare slugs. Rejected: a string shorthand for definitions (two representations), and declaring markers and holders up front in lists (extra lists only for labels, with awkward scoping). | One visible convention: whether something is defined or referred to shows from its type. |
| 41 | 10 | Principles | Explicit over concise: verbosity is acceptable when it buys explicitness. Patterns are relatively small, so file size is not a concern. | Stated as a general principle for future choices, such as rejecting string shorthands. |
| 42 | 10 | Stitches | Operation entries are explicit objects, {"operation": "k", "yarn": "mc"} or {"operation": "pso"}, replacing the "k:mc" string form, which is now an error. A pick-up's with takes the same object. | Explicit over concise, and consistent with every other entry being an object. |
| 43 | 10 | Principles | Clarifies explicit over concise: be explicit about what is not otherwise determined, and do not restate what is. Turning stays implicit at the end of every row, as row sides stay computed. Rejected: a required end: turn on every row. | Restating derived facts adds verbosity without adding information. |
| 44 | 10 | Seams and picking up | How a seam is sewn is represented: seam_methods defines techniques by what the sewing yarn passes under on side edges (row_ends: a bar, inset from the edge) and on cast on or bound-off edges (stitch_edges: a stitch, inset rows in). Each seam names its method. Only mattress stitch, the most common, is defined for now. | A named method would assume outside knowledge; defining it in the file follows how operations are defined by motions. |
| 45 | 11 | Sizes | Per-size counts are an explicit expression, {"per_size": {...}}, replacing the bare object keyed by size slugs. Every count is a number, per_size, or a formula, and they combine. | Size slugs can never collide with expression names, and new expression names can never break existing patterns. |
| 46 | 11 | Formulas | Computed counts use formulas: named expressions written as JSON trees (add, subtract, multiply, divide, round, and references to formulas, measurements and gauges). Rejected: a string expression language. | Optimized for machine readability and structure; patterns are rarely written by hand, and a hand-written DSL would sit on top anyway. |
| 47 | 11 | Formulas | Rounding is always an explicit round, to a multiple and in a direction. A count that is not a whole number is an error. Plain arithmetic only; no helpers such as spreading decreases. | Rounding choices are design decisions, such as a multiple of 4 plus 2 for rib. |
| 48 | 11 | Gauges | A pattern may have several gauges; each pattern segment names the one it is knit at. A gauge records the needle (metric and/or US size, not cross-checked), stitches over a width and rows over a height. The swatch's overall size is not recorded. | Rib, colorwork and stockinette really differ, and the measured area should not be assumed. |
| 49 | 11 | Measurements | Every length carries its unit (mm, cm or in); arithmetic converts and checks units, so a length can never end up as a count. Patterns are written in stitch and row counts; measurements are used only for gauge and size measurements. Ease is included in size measurements. | A pattern may mix units, and lengths in instructions become computed row counts. |
| 50 | 11 | Sizes | Static per-size counts and computed counts can be mixed in one pattern. Inferring formulas from a single-size pattern (automatic grading) is a separate tool, not part of the format. | Real patterns are often partly graded. |
| 51 | 11 | Formulas | Not supported for now: in-between sizes and grading rules that change across the size range. Expressions have no lengths, conditions, or min and max, so a rule switch can only be written per named size (per_size with formula entries), and a pattern with per_size counts can only be made in its named sizes. | Kept out of scope for now; noted on the Ideas tab with what it would need. |

## 15. Complete example

One piece, 224 pattern rows, four yarns. The app's examples include several multi-piece patterns.

```json
{
  "version": 11,
  "slug": "sample-panel",
  "label": "Sample panel",
  "description": "Ribbed hem, stockinette, wedges with and without markers, stranded colorwork and long floats, in one piece.",
  "construction": "flat",
  "yarns": [
    {"slug": "mc", "label": "Main color", "color": "navy"},
    {"slug": "c1", "label": "Contrast 1", "color": "cream"},
    {"slug": "c2", "label": "Contrast 2", "color": "rust"},
    {"slug": "c3", "label": "Contrast 3", "color": "moss"}
  ],
  "operations": [
    {"slug": "k", "label": "Knit", "motions": [{"do": "knit", "loops": 1, "through": "front"}]},
    {"slug": "p", "label": "Purl", "motions": [{"do": "purl", "loops": 1, "through": "front"}]},
    {
      "slug": "m1r",
      "label": "Make one right",
      "motions": [{"do": "lift_strand", "from": "back"}, {"do": "knit", "loops": 1, "through": "front"}]
    },
    {
      "slug": "m1l",
      "label": "Make one left",
      "motions": [{"do": "lift_strand", "from": "front"}, {"do": "knit", "loops": 1, "through": "back"}]
    },
    {
      "slug": "k2tog",
      "label": "Knit two together",
      "motions": [{"do": "knit", "loops": 2, "through": "front"}]
    },
    {
      "slug": "ssk",
      "label": "Slip, slip, knit",
      "motions": [
        {"do": "slip", "as": "knitwise"},
        {"do": "slip", "as": "knitwise"},
        {"do": "return_to_left", "loops": 2},
        {"do": "knit", "loops": 2, "through": "back"}
      ]
    },
    {"slug": "slip-knot", "label": "Slip knot", "motions": [{"do": "slip_knot"}]},
    {
      "slug": "long-tail",
      "label": "Long tail cast on",
      "motions": [{"do": "form_loop", "yarn": "tail", "on": "thumb"}, {"do": "knit_held", "yarn": "working"}]
    },
    {"slug": "pso", "label": "Pass over", "motions": [{"do": "pass_over"}]},
    {
      "slug": "fasten-off",
      "label": "Fasten off",
      "motions": [{"do": "cut_yarn"}, {"do": "pull_through"}]
    }
  ],
  "pieces": [
    {
      "slug": "panel",
      "label": "Panel",
      "segments": [
        {
          "type": "cast_on",
          "slug": "long-tail",
          "label": "Long tail",
          "rows": [
            {"join": "mc"},
            {
              "stitches": [
                {"operation": "slip-knot", "yarn": "mc"},
                {"repeat": [{"operation": "long-tail", "yarn": "mc"}], "times": 41}
              ]
            }
          ]
        },
        {
          "type": "pattern",
          "slug": "hem",
          "label": "Hem",
          "rows": [
            {
              "repeat": [
                {
                  "stitches": [
                    {
                      "repeat": [
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"}
                      ],
                      "times": {"until_remaining": 2}
                    },
                    {"operation": "k", "yarn": "mc"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "mc"},
                    {"operation": "p", "yarn": "mc"},
                    {
                      "repeat": [
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"}
                      ],
                      "times": {"until_remaining": 0}
                    }
                  ]
                }
              ],
              "times": 5
            }
          ]
        },
        {
          "type": "pattern",
          "slug": "body",
          "label": "Body",
          "rows": [
            {
              "repeat": [
                {
                  "stitches": [{"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                },
                {
                  "stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                }
              ],
              "times": 25
            }
          ]
        },
        {
          "type": "pattern",
          "slug": "four-color-diagonals",
          "label": "Four color diagonals",
          "rows": [
            {"join": "c1"},
            {"join": "c2"},
            {"join": "c3"},
            {
              "repeat": [
                {
                  "stitches": [
                    {
                      "repeat": [
                        {"operation": "k", "yarn": "c1"},
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "k", "yarn": "c3"},
                        {"operation": "k", "yarn": "c2"}
                      ],
                      "times": {"until_remaining": 2}
                    },
                    {"operation": "k", "yarn": "c1"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "c1"},
                    {"operation": "p", "yarn": "c2"},
                    {
                      "repeat": [
                        {"operation": "p", "yarn": "c3"},
                        {"operation": "p", "yarn": "mc"},
                        {"operation": "p", "yarn": "c1"},
                        {"operation": "p", "yarn": "c2"}
                      ],
                      "times": {"until_remaining": 0}
                    }
                  ]
                },
                {
                  "stitches": [
                    {
                      "repeat": [
                        {"operation": "k", "yarn": "c3"},
                        {"operation": "k", "yarn": "c2"},
                        {"operation": "k", "yarn": "c1"},
                        {"operation": "k", "yarn": "mc"}
                      ],
                      "times": {"until_remaining": 2}
                    },
                    {"operation": "k", "yarn": "c3"},
                    {"operation": "k", "yarn": "c2"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "c3"},
                    {"operation": "p", "yarn": "mc"},
                    {
                      "repeat": [
                        {"operation": "p", "yarn": "c1"},
                        {"operation": "p", "yarn": "c2"},
                        {"operation": "p", "yarn": "c3"},
                        {"operation": "p", "yarn": "mc"}
                      ],
                      "times": {"until_remaining": 0}
                    }
                  ]
                }
              ],
              "times": 3
            },
            {"cut": "c1"},
            {"cut": "c2"},
            {"cut": "c3"}
          ]
        },
        {
          "type": "pattern",
          "slug": "long-floats",
          "label": "Long floats",
          "rows": [
            {"join": "c1"},
            {
              "repeat": [
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {
                      "repeat": [
                        {"catch": "c1"},
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "k", "yarn": "mc"},
                        {"operation": "k", "yarn": "mc"}
                      ],
                      "times": 5
                    },
                    {"repeat": [{"operation": "k", "yarn": "c1"}], "times": 21}
                  ]
                },
                {
                  "stitches": [
                    {"repeat": [{"operation": "p", "yarn": "c1"}], "times": 21},
                    {
                      "repeat": [
                        {"catch": "c1"},
                        {"operation": "p", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"},
                        {"operation": "p", "yarn": "mc"}
                      ],
                      "times": 5
                    },
                    {"catch": "c1"},
                    {"operation": "p", "yarn": "mc"}
                  ]
                }
              ],
              "times": 2
            },
            {"cut": "c1"}
          ]
        },
        {
          "type": "pattern",
          "slug": "wedge",
          "label": "Wedge",
          "rows": [
            {
              "repeat": [
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {"operation": "m1r", "yarn": "mc"},
                    {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 1}},
                    {"operation": "m1l", "yarn": "mc"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                },
                {
                  "stitches": [{"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                },
                {
                  "stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                }
              ],
              "times": {"until_stitches": 60}
            }
          ]
        },
        {
          "type": "pattern",
          "slug": "reverse-wedge",
          "label": "Reverse wedge",
          "rows": [
            {
              "repeat": [
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {"operation": "ssk", "yarn": "mc"},
                    {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 3}},
                    {"operation": "k2tog", "yarn": "mc"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                },
                {
                  "stitches": [{"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                },
                {
                  "stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]
                }
              ],
              "times": {"until_stitches": 42}
            }
          ]
        },
        {
          "type": "pattern",
          "slug": "marker-wedges",
          "label": "Marker wedges",
          "rows": [
            {
              "stitches": [
                {"operation": "k", "yarn": "mc"},
                {"pm": {"slug": "a"}},
                {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_remaining": 1}},
                {"pm": {"slug": "b"}},
                {"operation": "k", "yarn": "mc"}
              ]
            },
            {
              "stitches": [
                {"operation": "p", "yarn": "mc"},
                {"sm": "b"},
                {"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_marker": "a"}},
                {"sm": "a"},
                {"operation": "p", "yarn": "mc"}
              ]
            },
            {
              "repeat": [
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {"sm": "a"},
                    {"operation": "m1r", "yarn": "mc"},
                    {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_marker": "b"}},
                    {"operation": "m1l", "yarn": "mc"},
                    {"sm": "b"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "mc"},
                    {"sm": "b"},
                    {"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_marker": "a"}},
                    {"sm": "a"},
                    {"operation": "p", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {"sm": "a"},
                    {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_marker": "b"}},
                    {"sm": "b"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "mc"},
                    {"sm": "b"},
                    {"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_marker": "a"}},
                    {"sm": "a"},
                    {"operation": "p", "yarn": "mc"}
                  ]
                }
              ],
              "times": {"until_stitches": 60}
            },
            {
              "repeat": [
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {"sm": "a"},
                    {"operation": "ssk", "yarn": "mc"},
                    {
                      "repeat": [{"operation": "k", "yarn": "mc"}],
                      "times": {"until_marker": "b", "before": 2}
                    },
                    {"operation": "k2tog", "yarn": "mc"},
                    {"sm": "b"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "mc"},
                    {"sm": "b"},
                    {"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_marker": "a"}},
                    {"sm": "a"},
                    {"operation": "p", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "k", "yarn": "mc"},
                    {"sm": "a"},
                    {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_marker": "b"}},
                    {"sm": "b"},
                    {"operation": "k", "yarn": "mc"}
                  ]
                },
                {
                  "stitches": [
                    {"operation": "p", "yarn": "mc"},
                    {"sm": "b"},
                    {"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_marker": "a"}},
                    {"sm": "a"},
                    {"operation": "p", "yarn": "mc"}
                  ]
                }
              ],
              "times": {"until_stitches": 42}
            },
            {
              "stitches": [
                {"operation": "k", "yarn": "mc"},
                {"rm": "a"},
                {"repeat": [{"operation": "k", "yarn": "mc"}], "times": {"until_marker": "b"}},
                {"rm": "b"},
                {"operation": "k", "yarn": "mc"}
              ]
            },
            {
              "stitches": [{"repeat": [{"operation": "p", "yarn": "mc"}], "times": {"until_remaining": 0}}]
            }
          ]
        },
        {
          "type": "bind_off",
          "slug": "standard-bind-off",
          "label": "Standard bind off",
          "rows": [
            {
              "stitches": [
                {"operation": "k", "yarn": "mc"},
                {
                  "repeat": [{"operation": "k", "yarn": "mc"}, {"operation": "pso"}],
                  "times": {"until_remaining": 0}
                },
                {"operation": "fasten-off", "yarn": "mc"}
              ]
            }
          ]
        }
      ]
    }
  ]
}
```
