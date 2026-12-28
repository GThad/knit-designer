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
the identifiers of pieces, yarns, stitches and other parts, use their own syntax: lowercase
letters and digits in groups separated by `-` (`long-tail-cast-on`).

## Operations and stitches

A row is a list of **operations**: the actions a knitter takes, in order, to make progress on the
knitting. A **stitch** is one kind of operation: working yarn in one specific way, such as a knit,
a purl, a decrease or a cast on (`{ "stitch": "k2tog", "yarn": "mc" }`). Every stitch is worked in a
yarn, so each one names its yarn. The other operations use no yarn of their own: placing,
slipping and removing markers, holding and resuming stitches, picking up stitches along an edge,
catching a float, and repeating other operations.

"Stitches" also keeps its everyday sense of loops on the needle, as in a gauge's 22 stitches,
holding 5 stitches or repeating until 0 stitches remain. Those are counts of loops, not stitches
worked.

A move of the needles alone, such as passing one stitch over another, isn't an operation of its
own: it is part of the stitch it finishes. Binding off is `bo-kwise` (knit a stitch, then pass the
one before it over), not a knit followed by a separate pass over.

## Stitches come from a fixed set

A pattern names the stitches its rows work (`k`, `ssk`, `long-tail-cast-on`), but doesn't define
them. The set of stitches is fixed by pattern-core, which knows how each one is worked. A file
that defined its own would gain nothing: a stitch is only useful to a program that can work it, so
one that program doesn't know couldn't be shown or checked anyway. Keeping the set in one place
also means every pattern's `k` is the same stitch, and a misspelt or unknown stitch is an issue
when the file is read.

The cost is that a new stitch needs a new release of pattern-core, and an older release rejects a
file that uses a stitch added after it.

Stitch slugs follow the [Craft Yarn Council's knitting
abbreviations](https://www.craftyarncouncil.com/standards/knitting-abbreviations), the standard
the yarn industry's designers and publishers use, written in lowercase (`k2tog`, `m1l`, `ssk`). A
stitch that combines abbreviations joins them with `-` (`sl1p-wyib`: slip one purlwise with the
yarn in back; `bo-kwise`: bind off one stitch knitwise). One the Council has no abbreviation for is
spelled out (`double-stitch`, `fasten-off`). Names for people, such as "Knit two together", are
the app's to give.

## Seam methods come from a fixed set

A seam names the method it is sewn by (`"method": "mattress-stitch"`) and doesn't define it, for
the same reason a pattern names its stitches: a method is only useful to a program that knows how
it is sewn. The set is fixed by pattern-core. How far in from each edge a seam is sewn (`inset`:
stitches on a side edge, rows on a cast-on or bound-off edge) is a choice for each seam, not part
of the method: mattress stitch is the same technique half a stitch or two stitches in. The
Council has no abbreviations for seam methods, so their slugs are spelled out.

## Yarns are joined where they are worked, and cut where the designer says

A pattern doesn't say where a yarn is joined. Joining a yarn means working a stitch with it, so a
yarn is joined at the first stitch worked in it, or the first after it was cut.

Cutting can't be inferred the same way. After a yarn's last stitch for a while, a knitter can
carry it, up the side or behind the work, until it is used again, or cut it and join it again
later. The two make different fabric: a carried yarn leaves a strand, a cut one leaves two ends to
weave in. The choice is the designer's, so the format doesn't impose one: a `cut` entry between
rows says the yarn is cut there, and a yarn that isn't cut is carried. Cutting a yarn and joining
it again rather than carrying it is as valid as carrying it. Fastening off at the end of a bind
off cuts the working yarn too, so a pattern only needs `cut` part of the way through a piece.

## Arithmetic is binary

`add`, `subtract`, `multiply` and `divide` each take exactly two operands:
`{ "add": [{ "formula": "body" }, 2] }`. A longer sum is a tree of them. Every arithmetic
expression then has the same shape, and nothing about the order of operands is left to a
convention: with any number of operands, `subtract` would have needed a rule for what
`[10, 3, 2]` means.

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

Where "there isn't one" has no plain value, the property is `null`. The only case left is an edge
stretch that runs from the edge's start or to its end (`"from": null`). `null` is the exception,
kept for cases like this.

Nothing is inherited either. Each piece states the side of its first row (`firstRow`); a pattern
has none to fall back on, because the first row's side depends on the piece. Rows don't state a
side: sides alternate from the piece's `firstRow`, and inside a repeat with an odd number of rows
one row falls on both sides.

## Every value is bounded

Every number, text, list and record in the format has a least and a most it can be, and a document
can only nest so deep. A value outside its bounds is almost always a typo, a corrupt file or hostile
input, so `read` reports it as the wrong shape rather than passing it on to code that could overflow,
lose precision, freeze or run out of memory on it.

- **Least values** follow what the value means: a length, a gauge's stitches and rows and the
  multiple `round` rounds to are at least 0.01, a seam's inset is at least 1, and a slug has at
  least one character. A label, a yarn's color, a description and every list may be empty: what a
  pattern with no sizes or a row with no operations means is for later checks to judge, not the
  file's shape.
- **Most values** are far beyond any real pattern, but small enough for code to handle safely:
  100,000 for those amounts, 1,000 for an inset, 1,000,000 either side of 0 for a number in an
  expression, 500 characters for a slug, 2,000 for a label or color and 300,000 (about 50,000
  words) for a description. A list of a pattern's parts, such as its sizes or pieces, and a record
  have at most 1,000 entries; a list of instructions (a segment's rows, a row's operations, a
  repeat's entries) at most 10,000, since it can write out every row or stitch of a large piece.
- **Nesting** is at most 50 levels of arrays and objects. The format's own structure takes up to
  about 17, which leaves plenty for expressions inside expressions and repeats inside repeats.
  Checking and decoding a document recurse into it, and decoding takes time that grows with the
  square of the depth (about 0.1 s at 50 levels), so `read` turns away a deeper document before
  either.

The bounds don't depend on a length's unit or what it measures, and a value that is unlikely but
possible is read without a warning: the bounds keep out what can't be a pattern, not what is
unusual. Only the numbers written in an expression are bounded: what an expression evaluates to is
for working the pattern out to check, not for reading it. The file as a whole has no size limit.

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
the order the format's schema defines, and the file ends with a newline. Keys that are data, such
as a per-size table's sizes, come in JavaScript's order for an object's keys: those that look like
whole numbers, such as a size `36`, first and ascending, then the rest in the order they were
added. JavaScript can't keep an object's keys in any other order, and a per-size table's order
means nothing, so slugs may still be all digits. Indentation is an option of `write`, 0 to 10
spaces (two by default). A file `write` wrote reads and writes back byte for byte, so saving an
unchanged pattern doesn't change its file, and diffs between versions of a file show only what
changed. A file written by hand may change when written back: in its layout, its keys' order, how
its numbers and strings are spelled, and its negative zeros, which are written as 0.

`write` takes only valid patterns, ones `read` could return, and doesn't check what it's given:
the app builds its patterns itself, and a check on every save would repeat what the types and the
app's own logic already guarantee. What it does with anything else, such as `Infinity` or a key
the format doesn't have, isn't specified.
