import type {
	Evaluated,
	SizedPattern,
	SizedPiece,
	SizedRow,
	SizedSegment,
} from "../../evaluate/model/sized.ts";
import type { Infer } from "../../file/model/schema/pattern.ts";
import type { Side, WorkStitch } from "../../file/model/schema/types.ts";

// A pattern with its repeats written out: what expanding a sized pattern
// makes of it, and what knitting it starts from. Every row is the operations
// worked in it, in order, with nothing left to decide.

/** A hold, written out: how many stitches it moves. */
export interface ExpandedHold {
	/** The kind of operation. */
	readonly type: "hold";
	/** The stitch holder the stitches are moved to. */
	readonly holder: Infer<"definition">;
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

/**
 * One row, as worked: the row in one size, with its operations written out
 * and the side it's worked on.
 */
export type ExpandedRow = Omit<SizedRow, "operations"> & {
	/** The side of the fabric facing the knitter as the row is worked. */
	readonly side: Side;
	/** The operations worked, in order: repeats written out. */
	readonly operations: readonly ExpandedOperation[];
};

/**
 * One segment, as worked: the segment in one size, with every row it works
 * written out and the stitches it ends with.
 */
export type ExpandedSegment = Omit<SizedSegment, "rows"> & {
	/** Every row worked in the segment, in order: row repeats written out. */
	readonly rows: readonly ExpandedRow[];
	/** How many live stitches are on the needles at the end of the segment. */
	readonly stitches: number;
};

/** One piece, as worked: the piece in one size, with its segments as worked. */
export type ExpandedPiece = Omit<SizedPiece, "segments"> & {
	/** The piece's segments, in order. */
	readonly segments: readonly ExpandedSegment[];
};

/**
 * A pattern in one size with its repeats written out: the pattern in that
 * size, with its pieces as worked.
 */
export type ExpandedPattern = Omit<SizedPattern, "pieces"> & {
	/** The pattern's pieces, in order. */
	readonly pieces: readonly ExpandedPiece[];
};

/** The rules {@link expand} checks a pattern by, each named `category/rule`. */
export const EXPAND_RULES = [
	// A row can't be worked: a stitch works loops that aren't on the needle,
	// a repeat never comes to its stop or goes past it, or a marker isn't
	// where it's slipped, removed or worked to.
	"expansion/invalid",
] as const;

/** One of the {@link EXPAND_RULES}. */
export type ExpandRule = (typeof EXPAND_RULES)[number];

/**
 * A reason a pattern can't be expanded.
 *
 * @remarks
 * Every expand issue stops the pattern being expanded, so none has a
 * severity.
 */
export interface ExpandIssue {
	/** The rule the pattern breaks. */
	readonly rule: ExpandRule;
	/** What is wrong, for people. */
	readonly message: string;
	/** Where it is, as a JSON Pointer into the pattern; the empty string is the whole pattern. */
	readonly path: string;
}

/**
 * The result of expanding a pattern: the pattern with its rows written out,
 * or the issues that say why it can't be.
 */
export type ExpandResult =
	| {
			/** True: the pattern was expanded. */
			readonly ok: true;
			/** The pattern with every row written out. */
			readonly pattern: ExpandedPattern;
	  }
	| {
			/** False: the pattern can't be expanded. */
			readonly ok: false;
			/** Why not. */
			readonly issues: readonly ExpandIssue[];
	  };
