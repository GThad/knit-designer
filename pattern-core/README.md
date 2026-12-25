# pattern-core

The library for Knit Designer's pattern format.
It reads and writes pattern files, and works out what a pattern makes.

A pattern file is JSON underneath, but callers only see its bytes: reading takes bytes and writing
gives bytes, so the storage format can change without changing them. Getting the bytes to and from
disk or anywhere else is the caller's job.

It is pure TypeScript: its `src/` can't use Node or DOM APIs, so it runs anywhere, including the
desktop app's renderer and, later, web workers. Every function is deterministic and synchronous.
Import it only through its entry point, `src/index.ts`.

## API

- `read(bytes)`: reads a pattern file's bytes (a `Uint8Array`) into a `Pattern`. It never throws:
  bytes that aren't UTF-8 JSON, a different format version or a document that doesn't match the
  schema come back as read issues (`ReadIssue`), each with a rule from `READ_RULES` and a JSON
  Pointer to where in the file it is. Any read issue means the file can't be read. Where a value
  can take one of several shapes, such as an operation or an expression, the shape it was meant
  to be is told by its keys, and only that shape's issues are reported.
- `write(pattern, options?)`: writes a `Pattern` as a file's bytes, with every object's keys in
  schema order, so the same pattern with the same options always gives the same bytes. `indent`
  (default 2) sets the spaces per level. Every example file in `test/unit/data/example-files/`
  round-trips byte for byte.
- `resolve(pattern, size)`: runs a pattern's rows on a model of the needles, for one size
  (`undefined` for a pattern without sizes), piece by piece. It returns a `ResolvedPattern`: every
  row and loop with its stitch, yarn and the loops it was made from, laid out across the fabric
  (`x`) and up it (`level`), with each piece's edges and the seams between pieces, and the
  problems found while resolving (`ResolveIssue`: a rule from `RESOLVE_RULES`, a severity, and the
  piece and segment it comes from). This is the shared input of the views.
- `FORMAT_VERSION`, the version of the format this library reads and writes.
- `STITCHES`, the stitches a pattern can work, by slug. A row is a list of operations, the actions
  a knitter takes in order; working a stitch in a yarn is one kind, and placing a marker or
  holding stitches are others. The set of stitches is fixed: patterns name stitches and don't
  define them. Slugs follow the [Craft Yarn Council's knitting
abbreviations](https://www.craftyarncouncil.com/standards/knitting-abbreviations) in lowercase
  (`k2tog`, `ssk`, `m1l`), joined with `-` where a stitch combines them (`sl1p-wyib`), and are
  spelled out where the Council has no abbreviation (`fasten-off`). Use the Council's terms when
  adding one.
- `SEAM_METHODS`, the ways a pattern can sew edges together, by slug. Fixed in the same way: a
  seam names its method (`mattress-stitch`) and says how far in from each edge it is sewn.
- Types: `Pattern` and `ResolvedPattern`, and every type the functions and those two refer to,
  such as `ReadResult`, `ReadIssue`, `Loop` and `ResolvedRow`, so callers can name anything the API
  hands them. Everything in a `Pattern` is read-only: changing a pattern makes a new one.

Functions and values are exported when the app needs them. Types are exported whenever the public
API uses them.

## Not yet

- **Validation.** The only issues `resolve` reports so far are loops its edge rules can't place.
  Edges are decided by segment type, so stitches cast on, picked up, or bound off after a live
  stitch in a segment whose type doesn't say how get an `edges/…` error. These rules go when
  edges come from each piece's outline (issue #63). Otherwise `resolve` assumes a valid pattern:
  references resolve, counts come out whole, repeats reach their stop condition. An invalid pattern
  can resolve to nonsense or never finish. Validation rules, issues with sizes and resolved
  positions, and resolving invalid patterns as far as possible (architecture section 3) come next.
- More operations (only the ones the examples use exist so far), standard edits, migrations and
  source maps from resolved rows back to the document.

## Layout

Code is grouped by what it does, and types (models) are kept apart from the functions that use
them: each directory's types are in its own `model/`.

- `model/`: the pattern document. `schema/` has the format as TypeBox definitions, one file per
  area, merged in `pattern.ts`; `types.ts` has the static types. Every definition is an object and
  unions are written inline, because TypeBox infers `any` where a union refers back to itself.
  `stitches.ts` and `seams.ts` list the stitches and seam methods a pattern can name.
- `file/`: reading and writing pattern files. `write` walks the JSON Schema to order keys, and
  `shape.ts` walks it to say why a value doesn't match.
  `model/file.ts` has the types they use, including the issues reading finds and their rules, and
  `utils.ts` the helpers they share.
- `resolve/`: the needle simulation, ported from the reference engine in `docs/spec.html` (since
  deleted from `docs/`; git history keeps it). `evaluate.ts` works out counts from expressions
  (`perSize`, formulas, measurements, gauges, arithmetic with units, explicit rounding);
  `stitches.ts` has the hand motions each stitch is made of; `motions.ts` works a stitch's
  motions, `operations.ts` a row's operations and `rows.ts` its rows; `layout.ts` lays rows out
  and `edges.ts` derives edges and checks the loops it can't place; `state.ts` has helpers for the
  simulation's state. In `model/`, `resolved.ts` is the read-only output, `issue.ts` the issues
  resolving finds and their rules, `state.ts` the mutable state the output is built in,
  `motions.ts` the motions' types and `evaluate.ts` the evaluator's types.
- `encoding.d.ts`: declares `TextEncoder` and `TextDecoder`, which every runtime has but
  TypeScript declares only alongside the DOM and Node APIs that `src/` leaves out.

## Tests

`test/unit/` follows the given / when / then convention in the root README, and is organized by
area, as `src/` is:

- `file/`: `read` and `write`, and `bytes.ts`, which converts between text and bytes for them.
- `resolve/`: resolving patterns (`resolve.test.ts` on a plain swatch, `stitches.test.ts` on
  stitches, markers, short rows and held stitches, `issues.test.ts` on resolve issues,
  `example-files.test.ts` on every example file) and the evaluator (`evaluate.test.ts`).
- `data/`: the test data both areas use.

The test data is in `test/unit/data/`:

- `example-files/`: example files, patterns in the format as they are kept on the filesystem,
  which `example-files.ts` loads.
- `patterns.ts`: test data of the domain, small hardcoded patterns and parts of patterns for
  givens.
- `resolved/`: what resolving each example gives in each size, one module per example (stitch
  and row counts, edges, seams, and a digest of every loop's position and every row), typed by
  `ResolvedSummary`. `resolve/example-files.test.ts` checks every example against it. The values
  were first made by the reference engine the resolver was ported from, so a change there means
  the resolver no longer agrees with it.

Resolving takes about 1.5 to 3.5 µs per loop (a 400-stitch by 1,000-row piece in about 1 s).
