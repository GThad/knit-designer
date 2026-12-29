import type {
	EdgeStretch,
	ExpandedPattern,
	ExpandedRow,
	SegmentType,
	Stitch,
	WorkStitch,
} from "../../../src/index.ts";

// Where each row and stitch of an expanded pattern is worked, and the loops
// each stitch makes, as a knitter counts them: for knitting's tests to work
// their expected fabric and trace out from the rows they're given.

/** How many loops each stitch makes, as a knitter counts them. */
const MADE: { readonly [S in Stitch]: number } = {
	k: 1,
	p: 1,
	k2tog: 1,
	ssk: 1,
	m1l: 1,
	m1r: 1,
	"sl1p-wyib": 0,
	"sl1p-wyif": 0,
	// The yarn over beside the slipped loop.
	"double-stitch": 1,
	"slip-knot": 1,
	"long-tail-cast-on": 1,
	"pick-up-and-knit": 1,
	"bo-kwise": 1,
	"bo-pwise": 1,
	"fasten-off": 0,
};

/** A row of an expanded pattern, and where it's worked. */
export interface RowWorked {
	/** The row. */
	readonly row: ExpandedRow;
	/** Its place among every row of the pattern, in the order worked. */
	readonly index: number;
	/** Its piece's index. */
	readonly piece: number;
	/** Its segment's index in the piece. */
	readonly segment: number;
	/** Its segment's type. */
	readonly segmentType: SegmentType;
	/** Its index among its segment's rows. */
	readonly segmentRow: number;
}

/** A stitch an expanded pattern works, where, and the loops it makes. */
export interface StitchWorked {
	/** The row it's worked in. */
	readonly row: RowWorked;
	/** The index of the operation that works it in the row. */
	readonly operation: number;
	/** The stitch and its yarn. */
	readonly stitch: WorkStitch;
	/** Where along an edge it's picked up; `null` when it isn't part of a pick-up. */
	readonly pickUp: {
		readonly stretch: EdgeStretch;
		readonly stitch: number;
		readonly stitches: number;
	} | null;
	/** The ids of the loops it makes: every loop is numbered from 0, in the order made. */
	readonly loops: readonly number[];
}

/**
 * Every row of an expanded pattern, in the order worked.
 *
 * @param pattern - The pattern.
 * @returns Its rows, piece by piece and segment by segment.
 */
export function rowsWorked(pattern: ExpandedPattern): readonly RowWorked[] {
	return pattern.pieces
		.flatMap((piece, pieceIndex) =>
			piece.segments.flatMap((segment, segmentIndex) =>
				segment.rows.map((row, segmentRow) => ({
					row,
					piece: pieceIndex,
					segment: segmentIndex,
					segmentType: segment.type,
					segmentRow,
				})),
			),
		)
		.map((row, index) => ({ ...row, index }));
}

/**
 * Every stitch an expanded pattern works, in the order worked: each
 * stitch's operation, and each stitch of a pick-up.
 *
 * @param pattern - The pattern.
 * @returns Its stitches, each with the loops it makes.
 */
export function stitchesWorked(
	pattern: ExpandedPattern,
): readonly StitchWorked[] {
	let loops = 0;
	function worked(
		row: RowWorked,
		operation: number,
		stitch: WorkStitch,
		pickUp: StitchWorked["pickUp"],
	): StitchWorked {
		const made = Array.from(
			{ length: MADE[stitch.stitch] },
			(_, at) => loops + at,
		);
		loops += made.length;
		return { row, operation, stitch, pickUp, loops: made };
	}
	return rowsWorked(pattern).flatMap((row) =>
		row.row.operations.flatMap((entry, operation) => {
			if ("stitch" in entry) {
				return [worked(row, operation, entry, null)];
			}
			if ("pickUp" in entry) {
				const { pickUp: stretch, stitches } = entry;
				return Array.from({ length: stitches }, (_, stitch) =>
					worked(row, operation, entry.with, { stretch, stitch, stitches }),
				);
			}
			return [];
		}),
	);
}
