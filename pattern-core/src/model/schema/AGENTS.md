# Pattern Schema Conventions

- The order of an object schema's keys is the format's key order: `write` writes every object's
  keys in it. Reordering keys changes every file written.
- A change to an object schema's keys or their order needs the same change in the arbitraries in
  pattern-core's `test/unit/data/arbitraries.ts`, which list each object's keys in schema order.
- The arbitraries import the format's fixed values (such as `SLUG_REGEX` and vocabularies like
  `SEGMENT_TYPES`) from here, so they generate every value the format allows. Export a new fixed
  value for them rather than copying it into the tests.
- Every example file in pattern-core's `test/unit/data/example-files/` must still read, and write
  back byte for byte. A schema change that changes them updates the files in the same pull request.
