# biome-plugins

Biome lint rules for this repository's conventions that no built-in rule covers. The root
`biome.jsonc` lists them under `plugins`, so they run in every project's `lint` script, at error
level.

## noTodoComments

Reports every comment that contains TODO, FIXME or XXX as a word of its own, in any case, so
`todo:` is reported and `mastodon` and `to-do` aren't. Deferred work goes in a GitHub issue,
which can be tracked and closed, rather than in a comment that the next change copies. Strings,
template literals and JSX text aren't comments, so a marker in them isn't reported.

It covers JavaScript, TypeScript, JSX and TSX, including scripts embedded in other files. Biome's
plugins can't report comments in Markdown, MDX, HTML, YAML or JSONC, so those aren't checked.

To keep a comment that must name a marker, suppress the rule on it with a reason:

```ts
// biome-ignore lint/plugin/noTodoComments: quotes a third-party changelog
```

## Upgrading Biome

The rules are JavaScript plugins, which Biome still calls a Developer Preview: their API can
change in a patch release. The tests run each rule through Biome's CLI, on the version this
project installs, so `pnpm --filter @knit-designer/biome-plugins test` shows whether an upgrade
broke one. Keep `@biomejs/runtime`, which provides the API's types, on the same version as
`@biomejs/biome`.
