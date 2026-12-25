import type { Infer } from "./pattern.ts";

// The types of a pattern document and its parts. All are read-only: changing a
// pattern makes a new one.

/** A whole pattern document: a garment's pieces, how they are knit, and how they are finished. */
export type Pattern = Infer<"pattern">;
/** A length with its unit. */
export type Length = Infer<"length">;
/** One size the pattern comes in, with its body measurements. */
export type Size = Infer<"size">;
/** A gauge: how many stitches and rows a knitted swatch has in a width and height, on a needle. */
export type Gauge = Infer<"gauge">;
/** A named expression that other expressions can refer to, evaluated once per size. */
export type Formula = Infer<"formula">;
/** One piece of the garment, knit as a run of segments. */
export type Piece = Infer<"piece">;
/** A stage of a piece: casting on, picking up, the pattern rows, or binding off. */
export type Segment = Infer<"segment">;
/** A stretch of one piece's edge, optionally between two removable markers. */
export type EdgeStretch = Infer<"edgeStretch">;
/** A seam joining two edge stretches, in a yarn and by a seam method. */
export type Seam = Infer<"seam">;

/** A count or a length: a number, or an expression that evaluates to one. */
export type Expression =
	| number
	| Infer<"perSize">
	| Infer<"formulaReference">
	| Infer<"measurementReference">
	| Infer<"gaugeReference">
	| Infer<"add">
	| Infer<"subtract">
	| Infer<"multiply">
	| Infer<"divide">
	| Infer<"round">;

/** How many times a stitch repeat runs, or how many stitches to hold. */
export type StitchTimes =
	Expression | Infer<"untilRemaining"> | Infer<"untilMarker">;

/** One hand motion inside an operation. */
export type Motion =
	| Infer<"workMotion">
	| Infer<"slipMotion">
	| Infer<"returnToLeftMotion">
	| Infer<"liftStrandMotion">
	| Infer<"formLoopMotion">
	| Infer<"knitHeldMotion">
	| Infer<"plainMotion">;

/** Work an operation, with a yarn if it uses one. */
export type OperationEntry = Infer<"operationEntry">;

/** One entry in a row's stitch list. */
export type StitchEntry =
	| OperationEntry
	| Infer<"stitchRepeat">
	| Infer<"placeMarker">
	| Infer<"slipMarker">
	| Infer<"removeMarker">
	| Infer<"clip">
	| Infer<"hold">
	| Infer<"resume">
	| Infer<"pickUp">
	| Infer<"catch">;

/** One row: its stitches, worked and then turned. */
export type Row = Infer<"row">;

/** One entry in a segment's rows. */
export type RowEntry = Row | Infer<"rowRepeat"> | Infer<"join"> | Infer<"cut">;

/** The face of the fabric a row is worked on: right side or wrong side. */
export type Side = NonNullable<Row["side"]>;
/** The kind of a segment, which decides how its rows are worked. */
export type SegmentType = Segment["type"];
/** One of a piece's four edges. */
export type EdgeName = EdgeStretch["edge"];
