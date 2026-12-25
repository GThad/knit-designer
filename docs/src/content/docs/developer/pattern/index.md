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
