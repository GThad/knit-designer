# knit-designer-desktop Test Conventions

## Unit Tests

The principles behind these are in [CODING_CONVENTIONS.md](../../CODING_CONVENTIONS.md) (principles 10 and 11).

- Unit tests are in `unit/`, organized by area as `src/` is.
- The top-level `describe` names the unit under test, a nested `describe` names the given, and
  `it` names the then, in the present tense without "should". Read together they make a sentence.
- A test's body is three parts, separated by blank lines: build the input, make exactly one call to
  the unit, assert. A test that needs two calls is two tests, or one `it.each`.
- Assert on just the part of the output the test's name promises, with full equality on complete
  values, preferably one `toEqual`. No `expect.objectContaining`, `expect.stringContaining`,
  `expect.any` or `expect.arrayContaining`, and no checks of only a length or a flag where the
  value itself can be compared.
- Test data is hardcoded: constants and literals, spread to change a part
  (`{ ...REQUEST, channel: "open" }`), not functions that build it. A given shared by every test in a
  `describe` may go at the top of that `describe`.
- `it` for one case, `it.each` for a fixed set of cases, with the case in the test's name
  (`"%s"`). No loops inside a test, and no snapshots.
- A unit that accepts or rejects input has one `it` for valid input (an `it.each` over valid inputs) and one `it` for
  each way the input can be wrong, each asserting the issue it expects.
- Inputs that are files are kept as files, in `unit/data/`. Everything else, expected results
  included, is TypeScript.

## E2E Tests

- E2E tests are in `e2e/`, written with Playwright, and run against the last build.
- The smoke suite is the e2e tests tagged `{ tag: "@smoke" }`. It runs on every pull request and
  gates merging, so tag only fast tests of the app's core paths (it starts, a pattern opens, saving
  works), and keep the suite within a few minutes.
