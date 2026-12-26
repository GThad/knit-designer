# Testing

How tests are written in this repository, in every project. The commands that run them, and how CI
runs them, are in [README.md](README.md).

## Which Kind of Test

Test the code's own logic, with the kind of test that fits what's being checked:

- An example test for a fact of the domain, true of one input in particular.
- A property-based test where the answer follows from the input, for every input of a kind.
- A metamorphic test where the claim is that two inputs give the same result (for example, a
  pattern and the same pattern written and read back).
- An invariant over a corpus of real inputs, such as the example files, where inputs are hard to
  generate.

## Unit Tests

Each test is an example in three parts: a given (the situation), a when (the one
action under test) and a then (what comes of it).

- The top-level `describe` names the unit under test (`"read"`), a nested `describe` names the
  given (`"text that isn't JSON"`), and `it` names the then, as behavior in the present tense,
  without "should" (`"reports a JSON issue"`). Read together they make a sentence.
- The test's body has the three parts in order, separated by blank lines: build the input, make
  exactly one call to the unit, then assert on just the part of the output the test's name
  promises. Prefer one `toEqual` on that part to many assertions. A test that needs two calls is
  two tests, or one `it.each`.
- Assert with full equality on complete values: the whole issue, the whole parent, the whole
  message. No partial matchers (`expect.objectContaining`, `expect.stringContaining`,
  `expect.any`, `expect.arrayContaining`) and no checks of only a length or a flag where the
  value itself can be compared.
- Write what the then depends on in the test. Test data is hardcoded: constants and literals,
  spread to change a part (`{ ...EMPTY, finishing: [{ ...SEAM, inset: 0 }] }`), not functions
  that build it. Property-based tests are the exception (below). A given shared by every test in a
  `describe` may go at the top of that `describe`.
- Use `it` for one case and `it.each` for a fixed set of cases that must all pass, with the case
  in the test's name (`"can be sewn by %s"`), never a loop inside one test.
- Where a unit accepts or rejects input, write one `it` for the positive case and one `it` for each
  way the input can be wrong. The positive case is a property over valid inputs, with realistic ones
  such as the example files as its examples (below), or an `it.each` where no arbitrary generates
  the inputs. Each negative test asserts on the issue it
  expects, so their assertions differ; repeating the setup between them is fine.
- Test the code's own logic, not a library's. Types aren't tested either: the typecheck checks
  them.
- Inputs that are files, such as example pattern files, are kept as files, in the project's
  `test/unit/data/`. Everything else, including expected results, is TypeScript, so the compiler
  checks it against the types: no expected output in JSON files, and no snapshots.

## Property-Based Tests

Where a then holds for every input of a kind, such as "any pattern reads
back as written", the test is a property: [fast-check](https://fast-check.dev/) generates the
inputs, through `it.prop` from `@fast-check/vitest`. Properties sit beside example tests, in the
same files and `describe`s, and follow the same conventions, with two differences:

- The given is an arbitrary, a generator of inputs, instead of hardcoded data. Arbitraries are
  test data, so they live in `test/unit/data/` and are named for what they generate, in capitals
  and plural (`PATTERNS`, `SLUGS`). Functions that make arbitraries are camelCase
  (`withUnknownProperty`). Expected results are written in the test, from the generated input.
- Which documents break the pattern format's rules, and the issues `read` reports for each, are
  tested by properties: a valid pattern changed in one place, such as given a property no object
  of its shape has, and the one issue that change gets.

Each property tries 50 inputs per run, set with `fc.configureGlobal` in each project's Vitest setup
file, so the unit tests stay fast. A failing property prints its seed and the smallest input it
found that fails (the counterexample). Passing `{ seed, path }` as the property's parameters
replays it.

Realistic inputs a property should always try, such as the example files, or inputs that once
broke it, go in its `examples` parameter rather than in a test of their own: fast-check tries them
first, and shrinks one that fails. Examples take the place of generated inputs, so a property with
examples raises its `numRuns` by their number. Example tests stay where a then is about one input
in particular.

## Smoke Tests

The smoke suite is the e2e tests tagged `@smoke` (Playwright's `{ tag: "@smoke" }`). It runs on
every pull request and gates merging, so tag only fast tests of the app's core paths (it starts, a
pattern opens, saving works), and keep the suite within a few minutes.
