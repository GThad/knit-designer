import type { Infer } from "../../../model/schema/pattern.ts";
import type {
	Seam,
	SegmentType,
	Side,
	Size,
	WorkStitch,
} from "../../../model/schema/types.ts";
import type { Evaluated } from "../../evaluate/model/sized.ts";
import type { ResolveIssue } from "../../model/issue.ts";

// A pattern with its repeats written out: what expanding a sized pattern
// makes of it, and what knitting it starts from. Every row is the operations
// worked in it, in order, with nothing left to decide.

/** A hold, written out: how many stitches it moves. */
export interface ExpandedHold {
	/** The stitch holder the stitches are moved to. */
	readonly hold: Infer<"definition">;
	/** How many stitches are moved. */
	readonly stitches: number;
}

/**
 * One operation, as worked: a stitch, a marker, a holder, a pick-up or a
 * catch, with every count a number of stitches. Repeats are written out.
 */
export type ExpandedOperation =
	| WorkStitch
	| Infer<"placeMarker">
	| Infer<"slipMarker">
	| Infer<"removeMarker">
	| Infer<"clip">
	| ExpandedHold
	| Infer<"resume">
	| Evaluated<Infer<"pickUp">>
	| Infer<"catch">;

/** One row, as worked. */
export interface ExpandedRow {
	/** The side of the fabric facing the knitter as the row is worked. */
	readonly side: Side;
	/** Turned before the end of the needle: a short row. */
	readonly short: boolean;
	/** The operations worked, in order. */
	readonly operations: readonly ExpandedOperation[];
}

/** One segment, as worked. */
export interface ExpandedSegment {
	/** The kind of segment. */
	readonly type: SegmentType;
	/** The segment's slug. */
	readonly slug: string;
	/** The segment's name; empty when it has none. */
	readonly label: string;
	/** Every row worked in the segment, in order: row repeats written out. */
	readonly rows: readonly ExpandedRow[];
	/** How many live stitches are on the needles at the end of the segment. */
	readonly stitches: number;
}

/** One piece, as worked. */
export interface ExpandedPiece {
	/** The piece's slug. */
	readonly slug: string;
	/** The piece's name; empty when it has none. */
	readonly label: string;
	/** The side the piece's first pattern row is worked on. */
	readonly firstRow: Side;
	/** The piece's segments, in order. */
	readonly segments: readonly ExpandedSegment[];
}

/** A pattern in one size with its repeats written out. */
export interface ExpandedPattern {
	/** The size, or `undefined` for a pattern without sizes. */
	readonly size: Size | undefined;
	/** The pattern's pieces, in order. */
	readonly pieces: readonly ExpandedPiece[];
	/** The pattern's seams, in order. */
	readonly finishing: readonly Seam[];
	/** Problems found expanding the pattern, in the order found. */
	readonly issues: readonly ResolveIssue[];
}
