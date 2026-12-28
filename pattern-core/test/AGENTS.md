# pattern-core Test Conventions

## Test Data

- The inputs tests are built from are test data, in `unit/data/`, and test files import them
  rather than defining their own: arbitraries (`arbitraries/`), the example files
  (`example-files.ts`), and fixed values (`values.ts`): those a given is built around, such as
  `FORMULA`, and hardcoded inputs a property tries first, such as `NEGATIVE_ZERO_PATTERN`.
  The parts of the small swatch resolving's tests build on are fixed values too, in `swatch.ts`.
- A test keeps what its then depends on: the value it's about (the `-0` of a negative-zero test)
  and its expected result are written in the test. Data in `unit/data/` is background the then
  is written from, as from a generated input, not a value it must know.

## Example Files

- An example file is a realistic pattern: one a knitter would make, at a real size, in real
  yarn. Cover a feature of the format with generated data, not with an example file made for it.
- Its stitch and row counts match its gauge and the finished size its description gives, and
  its description says what it is to a knitter, not what a test checks.
- Name it for what it is, its fabric and its yarn weight: `scarf-seed-aran`,
  `gauge-swatch-2x2-rib-fingering`.
- Check its counts by hand before relying on them as expected results.

## Property-Based Tests

- Properties use `it.prop` from `@fast-check/vitest`, in the same files and `describe`s as example
  tests, and follow the same conventions, except that the given is an arbitrary.
- Arbitraries are test data: they live in `unit/data/arbitraries/`, named for what they generate in plural
  CONSTANT_CASE (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input,
  without repeating the logic under test.
- For a unit that accepts or rejects input, the valid-input `it` is a property over valid inputs.
- Each way a document can break the pattern format's rules is a property: a valid pattern modified
  in one place, and the one issue `read` reports for that modification.
- The pattern arbitraries label each value they make with its kind (`labelled`, in
  `unit/data/arbitraries/labels.ts`), so a modifier can find every value of a kind in a pattern,
  and `unit/data/arbitraries/bad-values.ts` says the values each kind can't be. A new field's arbitrary is
  labelled with the kind of value it is, and a new kind needs its bad values. A labelled
  arbitrary's name starts with `L_` (`L_SLUGS`) and a function that makes one with `l`
  (`lListOf`); the plain name (`SLUGS`) is the arbitrary without labels. A labelled arbitrary
  of a single value labels its unlabelled constant (`labelled(SLUGS, "slug")`), not an arbitrary
  written inline.
- Properties try 50 inputs per run, set by `fc.configureGlobal` in `unit/setup.ts`.
- Realistic inputs a property should always try, such as the example files, and inputs that once
  broke it, go in its `examples` parameter, not a test of their own. Examples replace generated
  inputs, so raise `numRuns` by their number.
- A failing property prints its seed and counterexample; pass that `{ seed, path }` as the
  property's parameters to replay it.

## Benchmarks

- Benchmarks are in `bench/`, organized by area as `unit/` is, in `*.bench.ts` files, and use
  `unit/data/` for their inputs. `pnpm --filter ./pattern-core run bench` runs them with
  `vitest.bench.config.ts`; `pnpm check` and pull requests don't, and CI runs them after merge
  (`.github/workflows/benchmarks.yml`).
- A benchmark times one function over each example file, in one `bench.compare`, so the table
  shows how its time grows with the file. Each benchmark's name gives the file's size in bytes.
- Each benchmark writes its result to `bench-results/<function>/<example file>.json`, with its
  `writeResult` option, and CI keeps that folder as an artifact of the run.
- A benchmark keeps each call's result and checks it after the run, so the engine can't skip the
  work and a benchmark never times a call that failed.
- Benchmarks don't assert how long anything takes: runners vary too much from run to run.
