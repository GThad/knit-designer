---
title: Overview
description: What a pattern is, and where its design decisions are recorded.
sidebar:
  order: 0
---

A pattern is the document Knit Designer edits: a garment's pieces, how each is knit, row by row,
and how the pieces are finished. In code, it is the `Pattern` object that pattern-core reads,
writes and resolves. A pattern is read-only: changing one makes a new one.

This section records the decisions behind the pattern and its file format, and why they were
made. How the code implements them is documented next to the code, in pattern-core's README and
its doc comments.

- [File format](./file-format/): how a pattern is stored, and what callers can rely on.

## Representations

A pattern has several representations, each for a different job:

- **The file:** the bytes on disk, which `read` takes and `write` returns.
- **The `Pattern`:** the document in memory, as read from a file and as edited.
- **The `ResolvedPattern`:** what the pattern makes, from `resolve`: every row and loop, laid out,
  with each piece's edges and the seams between pieces.
- **Views:** what the app shows and edits, such as charts, schematics and formulas as text.

The file and the `Pattern` are deliberately the same for now: both come from one schema, and
`read` and `write` only check and convert between bytes and that shape. They are kept as one
while the format is still changing often, because two copies would mean making every change
twice. `read` and `write` are already the boundary between them, so they can become real
conversions without any caller changing. That will happen when the two first need to differ:
most likely when a file of an older version has to be read into the current `Pattern` (issue
#61), or when the app needs data in a `Pattern` that a file shouldn't store, such as stable
identities for editing.

To keep that boundary intact, nothing outside pattern-core turns a `Pattern` into JSON or back:
saving, loading and sending a pattern go through `write` and `read`.

The schema is therefore a description of what is stored, closer to input and output than to the
app's logic. Logic that needs to know what a pattern makes, such as charts, counts and checks,
works on the `ResolvedPattern`. Views have their own forms of what they show. Formulas, for
example, are stored as trees of expression objects; showing a formula as text, or letting a
designer type one, is a conversion between text and expressions that the editor adds, without
changing the file.
