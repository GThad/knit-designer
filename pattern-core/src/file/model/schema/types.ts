import type { Infer } from "./pattern.ts";

// The types of a pattern document and its parts. All are read-only: changing a
// pattern makes a new one.

/** A whole pattern document: a garment's pieces, how they are knit, and how they are finished. */
export type Pattern = Omit<Infer<"pattern">, "sizes"> & {
	/**
	 * The sizes the pattern comes in, at least one. TypeBox can't infer a
	 * non-empty list from the schema's `minItems`, so the type says it here.
	 */
	readonly sizes: readonly [Size, ...Size[]];
};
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

/**
 * A count or a length: a number, or an expression that evaluates to one,
 * told apart by its `type`.
 */
export type Expression =
	| number
	| Infer<"perSize">
	| Infer<"formulaReference">
	| Infer<"measurementReference">
	| Infer<"gaugeReference">
	| Add
	| Subtract
	| Multiply
	| Divide
	| Round;

/** The sum of two expressions. */
export type Add = Infer<"add">;
/** The first of two expressions less the second. */
export type Subtract = Infer<"subtract">;
/** The product of two expressions. */
export type Multiply = Infer<"multiply">;
/** The first of two expressions divided by the second. */
export type Divide = Infer<"divide">;
/** An expression rounded to a multiple of a number, in a direction. */
export type Round = Infer<"round">;

/**
 * A count of stitches, rows or repeats: a whole number, or an expression that
 * can only evaluate to one. An expression that can evaluate to a fraction is
 * a count only inside a `round`.
 */
export type Count =
	| number
	| Infer<"countPerSize">
	| Infer<"positiveCountPerSize">
	| Infer<"countAdd">
	| Infer<"countSubtract">
	| Infer<"countMultiply">
	| Round;

/** How many times an operation repeat runs, or how many stitches to hold. */
export type OperationTimes =
	Count | Infer<"untilRemaining"> | Infer<"untilMarker">;

/** Work a stitch in a yarn. */
export type WorkStitch = Infer<"workStitch">;

/** A stitch and the yarn it is worked in, as a pick-up picks up with. */
export type StitchInYarn = Infer<"stitchInYarn">;

/** One action in a row: working a stitch, or another operation. */
export type Operation =
	| WorkStitch
	| Infer<"operationRepeat">
	| Infer<"placeMarker">
	| Infer<"slipMarker">
	| Infer<"removeMarker">
	| Infer<"clip">
	| Infer<"hold">
	| Infer<"resume">
	| Infer<"pickUp">
	| Infer<"catch">;

/** One row: its operations, worked in order, and then the work turned. */
export type Row = Infer<"row">;

/** One entry in a segment's rows. */
export type RowEntry = Row | Infer<"rowRepeat"> | Infer<"cut">;

/**
 * How many times a row repeat runs: a count, or until the needles hold a
 * number of stitches.
 */
export type RowTimes = Infer<"rowRepeat">["times"];

/** The face of the fabric a row is worked on: right side or wrong side. */
export type Side = Piece["firstRow"];
/** The kind of a segment, which decides how its rows are worked. */
export type SegmentType = Segment["type"];
/** One of a piece's four edges. */
export type EdgeName = EdgeStretch["edge"];
