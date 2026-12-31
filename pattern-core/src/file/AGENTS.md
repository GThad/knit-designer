# Pattern Schema Conventions

- An object schema's key order, in `model/schema/`, is the order `write` writes keys in, so
  reordering keys changes every file written.
- A change to an object schema's keys or their order needs the same change in pattern-core's
  `test/unit/data/arbitraries/patterns.ts`, which lists keys in schema order.
- The arbitraries import the format's fixed values (`SLUG_REGEX`, vocabularies like
  `SEGMENT_TYPES`) from `model/schema/`. Export a new one rather than copying it into the tests.
- Each variant of a union of objects has a `type`, `Type.Literal`, first among its keys, that no
  other variant of the union has; `write` picks a variant by it. A key isn't named for its
  variant's tag: an `add` holds `terms`, not `add`. Its arbitrary in `patterns.ts` is made with
  `lVariantOf`, which labels the tag.
- The example files in pattern-core's `test/unit/data/example-files/` must still read and write
  back byte for byte; a schema change that changes them updates them in the same pull request.
