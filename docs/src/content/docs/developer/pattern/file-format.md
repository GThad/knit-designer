---
title: File format
description: How a pattern is stored in a file, and the decisions behind it.
sidebar:
  order: 1
---

## The storage format is opaque

A pattern file is JSON underneath, encoded as UTF-8, but nothing outside pattern-core should rely
on that. Pattern files get their own file extension (such as `.pattern`; not settled yet) rather
than `.json`, and pattern-core's API deals only in bytes:

- `read(bytes)` takes a file's contents as a `Uint8Array` and returns the pattern, or issues
  saying why the file can't be read.
- `write(pattern, options?)` returns a file's contents as a `Uint8Array`.

Keeping the encoding private means it can change later, for example to a more compact or a
streaming encoding, without changing any caller.

Callers do all input and output themselves: reading from disk or the network, and storing the
result. That keeps pattern-core free of Node and browser APIs, and lets callers use whatever their
platform offers (`readFile`, `fetch`, `File`), since all of these deal in `Uint8Array`.

### Bytes, not streams

`read` and `write` take and return whole byte arrays, not web streams. Parsing JSON needs the
whole text anyway, so a stream would only be collected into bytes inside `read`. Streams would
also make reading and writing asynchronous, where today every pattern-core function is
synchronous. A caller with a stream converts it in one line (`new Response(stream).bytes()`). If
the storage format ever becomes one that can be read incrementally, a stream API can be added
next to these.

## Names are camelCase

The format follows common JSON conventions: property names and the values the format defines,
such as segment types, are camelCase (`firstRow`, `untilRemaining`, `castOn`, `pickUp`). Slugs,
the identifiers of pieces, yarns, operations and other parts, use their own syntax: lowercase
letters and digits in groups separated by `-` (`long-tail-cast-on`).

## Operations come from a fixed set

A pattern names the operations its rows work (`k`, `ssk`, `long-tail-cast-on`), but doesn't define
them. The set of operations is fixed by pattern-core, which knows how each one is worked. A file
that defined its own would gain nothing: an operation is only useful to a program that can work
it, so a stitch that program doesn't know couldn't be shown or checked anyway. Keeping the set in
one place also means every pattern's `k` is the same stitch, and a misspelt or unknown operation
is an issue when the file is read.

The cost is that a new stitch needs a new release of pattern-core, and an older release rejects a
file that uses a stitch added after it.

Operation slugs follow the [Craft Yarn Council's knitting
abbreviations](https://www.craftyarncouncil.com/standards/knitting-abbreviations), the standard
the yarn industry's designers and publishers use, written in lowercase (`k2tog`, `m1l`, `ssk`).
An operation that combines abbreviations joins them with `-` (`sl1p-wyib`: slip one purlwise with
the yarn in back; `bo-kwise`: bind off one stitch knitwise). One the Council has no abbreviation
for is spelled out (`double-stitch`, `fasten-off`). Names for people, such as "Knit two together",
are the app's to give.

Every operation is worked in a yarn, so every stitch entry names one. A move of the needles alone,
such as passing one stitch over another, isn't an operation of its own: it is part of the
operation it finishes. Binding off is `bo-kwise` (knit a stitch, then pass the one before it
over), not a knit followed by a separate pass over. Other instructions that use no yarn, such as
placing a marker or holding stitches, are entries of their own kinds rather than operations.

## Arithmetic is binary

`add`, `subtract`, `multiply` and `divide` each take exactly two operands:
`{ "add": [{ "formula": "body" }, 2] }`. A longer sum is a tree of them. Every operation then has
the same shape, and nothing about the order of operands is left to a convention: with any number
of operands, `subtract` would have needed a rule for what `[10, 3, 2]` means.

## Rounding to the nearest rounds halves up

A `round` expression with `"direction": "nearest"` rounds a value exactly halfway between two
multiples up: 98 rounded to a multiple of 4 is 100, and 102 is 104. The format doesn't state the
rule; it is how pattern-core evaluates rounding, recorded here so callers can rely on it. Ties are
common in knitting arithmetic, where counts are often even and repeats are often 2 or 4. A
designer who needs the other way rounds `"up"` or `"down"` instead.

## Every property is required

No property in the format is optional. A file states every value, including the plain ones:
`"label": ""` for no label, `[]` for no sizes or gauges, `false` for a row that isn't short. If a
missing property meant some default, that default would live in the code that reads the file, and
could drift from what the format says. Files are written by programs and are small, so the extra
length costs little.

Where "there isn't one" has no plain value, the property is `null`: a segment with no gauge
(`"gauge": null`), a seam method that doesn't sew one kind of edge, and an edge stretch that runs
from the edge's start or to its end. `null` is the exception, kept for these cases.

Nothing is inherited either. Each piece states the side of its first row (`firstRow`); a pattern
has none to fall back on, because the first row's side depends on the piece. Rows don't state a
side: sides alternate from the piece's `firstRow`, and inside a repeat with an odd number of rows
one row falls on both sides.

## Needles are named in one system

A gauge names its needle in either the US system or the metric system, never both:
`{ "us": "6" }` or `{ "metric": "4mm" }`. The two systems don't line up exactly: not every US
size has a metric size of the same diameter, so a gauge naming both could describe two different
needles. Designers work in one system anyway. Converting a gauge from one system to the other is
the job of code that needs it, not something the format records.

Metric sizes are names from a fixed list, like US sizes, not lengths: knitters call a needle "the
3.5mm", not a needle 0.35 cm across.

## Versions

Every pattern file has a `version`. The current format is version 1. pattern-core reads only
files of the current version and refuses others with an issue. Reading files of earlier
versions by migrating them to the current one is planned
([#61](https://github.com/GThad/knit-designer/issues/61)).

## Writing is deterministic

`write` always gives the same bytes for the same pattern and options: every object's keys come in
the order the format's schema defines, values that are data (such as a per-size table's sizes)
keep their order, and the file ends with a newline. Indentation is an option of `write`
(two spaces by default). A file written with the default options reads and writes back byte for
byte, so saving an unchanged pattern doesn't change its file, and diffs between versions of a file
show only what changed.
