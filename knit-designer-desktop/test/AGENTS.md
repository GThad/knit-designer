# knit-designer-desktop Test Conventions

## E2E Tests

- E2E tests are in `e2e/`, written with Playwright, and run against the last build.
- The smoke suite is the e2e tests tagged `{ tag: "@smoke" }`. It runs on every pull request and
  gates merging, so tag only fast tests of the app's core paths (it starts, a pattern opens, saving
  works), and keep the suite within a few minutes.
