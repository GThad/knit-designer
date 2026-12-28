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
  schema come back as a read issue (`ReadIssue`), with a rule from `READ_RULES` and a JSON Pointer
  to where in the file it is. Any read issue means the file can't be read. A document that doesn't
  match the schema is one `format/shape` issue for the whole file, which doesn't say where or why:
  such a file was damaged or edited by hand, which is rare. A negative zero in the file is read
  as 0.
- `write(pattern, options?)`: writes a `Pattern` as a file's bytes, UTF-8 JSON with a final
  newline. Every object's keys come in schema order, so the same pattern with the same options
  always gives the same bytes, and a file `write` wrote reads and writes back byte for byte. A
  record's keys (perSize's sizes, a size's measurements) are data and come in JavaScript's order:
  keys that look like whole numbers, such as a size `36`, first and ascending, then the rest in
  the order they were added, which for a pattern `read` returns is the file's. `indent` (an
  `Indent`, 0 to 10, default 2) sets the spaces per level. A negative zero is written as 0: no
  count or length in a pattern tells them apart. `write` takes a valid pattern, one `read` could
  return; what it does with anything else, such as `Infinity`, `NaN` or a key the format doesn't
  have, isn't specified. Every example file in `test/unit/data/example-files/` round-trips byte
  for byte.
- `resolve(pattern, size)`: runs a pattern's rows on a model of the needles, for one size
  (`undefined` for a pattern without sizes), piece by piece. It returns a `ResolvedPattern`: every
  row and loop with its stitch, yarn and the loops it was made from, laid out across the fabric
  (`x`) and up it (`level`), with each piece's edges and the seams between pieces, and the
  problems found while resolving (`ResolveIssue`: a rule from `RESOLVE_RULES`, a severity, and the
  piece and segment it comes from). This is the shared input of the views.
- `INDENTS`, the indents `write` takes, 0 to 10, for a caller offering a choice of them.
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
- `file/`: reading and writing pattern files. `write` walks the JSON Schema to order keys.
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

- `file/`: `read` and `write`, and the helpers their tests share: `bytes.ts`, which turns text into
  bytes; `layout.ts`, which reads a file's keys, indents and nesting levels from its text, so
  `write`'s tests check each thing it promises on its own; and `normalized.ts`, a pattern with its
  negative zeros as 0, as `read` and `write` treat it.
- `resolve/`: resolving patterns (`resolve.test.ts` on a plain swatch, `stitches.test.ts` on
  stitches, markers, short rows and held stitches, `issues.test.ts` on resolve issues,
  `example-files.test.ts` on every example file) and the evaluator (`evaluate.test.ts`).
- `data/`: the test data.
- `setup.ts`: Vitest's setup file, which sets how many inputs each property-based test tries (50).

Most tests are property-based: they check what holds for any pattern, or any document that is a
pattern but for one change, with fast-check generating them. Example tests check the example files.

The test data is in `test/unit/data/`:

- `example-files/`: example files, patterns in the format as they are kept on the filesystem,
  which `example-files.ts` loads. They are realistic patterns, ones a knitter would make, from
  gauge swatches to scarves, in a range of yarn weights, so tests try real inputs as well as
  generated ones. Generated data covers the format's features; the example files cover how real
  patterns use them.
- `arbitraries/`: generators of test data for the property-based tests.
  - `patterns.ts`: `PATTERNS`, which generates any pattern the format allows, with its keys in
    schema order, and `L_PATTERNS`, the same patterns with where each value of a kind is. Each
    object's arbitrary lists its keys in the order the schema does, so a change to the schema's
    order or shape needs the same change here. It takes the format's fixed values, such as
    `SLUG_REGEX` and the needle sizes, from `src/model/`, so it generates every value the schema
    allows; the rest of the tests import only through `src/index.ts`. Also `INDENTS`, any
    indent `write` takes.
  - `labels.ts`: the kinds of value the pattern arbitraries label, `labelled`, and the unwrapping
    that lists where each value of a kind is in a pattern.
  - `json.ts`: `JsonValue`, a JavaScript value JSON can represent, and `JSON_VALUES`, any of them.
  - `modifiers.ts`: the nodes in a document (`nodesIn`), each a value and its path; `modified`,
    which copies a document with one value modified; and modifiers of any document, each a
    function from a document to an arbitrary of it modified in one way, for `chain`, as in
    `PATTERNS.chain(withUnknownProperty)`: keys out of order, a property no object of its shape
    has, a record key that isn't a slug, a missing property at any depth, any value replaced. Also
    `hasRecords`, for documents that have a record.
  - `bad-values.ts`: for each kind, the values it can't be, and `withBadValue`, which puts one at
    any node of that kind in a pattern.
  - `files.ts`: arbitraries of files as bytes: strings in another encoding than UTF-8 (UTF-16 with
    a byte order mark, or Latin-1 that isn't also UTF-8), which `read` can't decode, and the files
    `write` writes.
  - `strings.ts`: arbitraries of strings: any string, lone surrogates included, and any string
    that isn't JSON, some starting with a byte order mark.
