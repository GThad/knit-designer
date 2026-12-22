# determine-risk

The deterministic part of determining risk in the `Determine Automerge Status` workflow: it lists
which of a pull request's files `.github/CODEOWNERS` owns. Any owned file makes the pull request
high risk, so the maintainer merges it by hand.

It reads the changed paths from standard input, one per line, and prints the owned ones. Matching
follows GitHub's CODEOWNERS rules: gitignore-like patterns, where the last matching rule decides and
a rule without owners releases a file. A missing or empty CODEOWNERS file is an error, so the gate
fails closed.

```sh
git diff --name-only main | pnpm --silent --filter @knit-designer/determine-risk run owned --codeowners "$PWD/.github/CODEOWNERS"
```

The workflow runs it from the base branch's checkout, so a pull request can't change the rules it is
judged by.
