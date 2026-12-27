# determine-risk

The deterministic part of determining risk in the `Determine Automerge Status` workflow. It has two
commands, both run from the base branch's checkout, so a pull request can't change the rules it is
judged by, and neither runs the pull request's code.

## owned

Lists which of a pull request's files `.github/CODEOWNERS` owns. Any owned file makes the pull
request high risk, so the maintainer merges it by hand.

It reads the changed paths from standard input, one per line, and prints the owned ones. Matching
follows GitHub's CODEOWNERS rules: gitignore-like patterns, where the last matching rule decides and
a rule without owners releases a file. A missing or empty CODEOWNERS file is an error, so the gate
fails closed.

```sh
git diff --name-only main | pnpm --silent --filter @knit-designer/determine-risk run owned --codeowners "$PWD/.github/CODEOWNERS"
```

## signals

Reads the pull request's changed files from standard input, as the files API lists them, one JSON
object per line, and prints one line of JSON with:

- `hard`: reasons that make the pull request high risk by themselves: a binary file that isn't an
  image whose contents changed (a rename or an empty file whose blob shows no new contents isn't
  one), a file with more than 20,000 changed lines, and an example pattern file
  (`pattern-core/test/unit/data/example-files/`) added, removed or renamed.
- `soft`: patterns the judge should look at, each with its files: a deleted test file, a file too
  large for GitHub to list its patch, a suppression of lint or type checks, a skipped test, dynamic
  code or markup, an API that reaches outside the code, a changed line that mentions a name
  `pattern-core/src/index.ts` exports, a change to the pattern format's schema or reading and
  writing files, a rename. They never decide the verdict.
- `facts`: the areas touched, lines added to sources and to tests, assertions added and removed,
  the images added, changed or renamed (the workflow saves them for the judge to look at), and for
  each changed file how many source and test files depend on it, directly or through others, by
  their imports on the base branch.

```sh
gh api --paginate repos/OWNER/REPO/pulls/N/files --jq '.[]' | pnpm --silent --filter @knit-designer/determine-risk run signals --repo "$PWD"
```

## CODEOWNERS stays complete

The gate trusts CODEOWNERS, so a file of a kind that must be owned but isn't would reach the judge.
The unit tests read the repository's CODEOWNERS and its tracked files, and fail if a configuration
file, manifest, workflow, agent instruction file, README or root dotfile isn't owned, or if a file that the gate
guards or a file that should stay with the judge is on the wrong side.
