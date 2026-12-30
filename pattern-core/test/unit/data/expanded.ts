import {
	type ExpandedPattern,
	type ExpandedRow,
	expand,
	type Side,
	type SizedPattern,
	type Stitch,
	type WorkStitch,
} from "../../../src/index.ts";
import { EXAMPLE_FILES } from "./example-files.ts";
import { inSize } from "./sized.ts";

// Patterns with their rows written out, as expanding makes them: what
// knitting starts from.

/**
 * The pattern, which must expand, as expand makes it: test data that
 * doesn't is a mistake in the test data.
 */
function expanded(pattern: SizedPattern): ExpandedPattern {
	const result = expand(pattern);
	if (!result.ok) {
		throw new Error(
			`Test data that expand doesn't pass: ${result.issues[0]?.message}`,
		);
	}
	return result.pattern;
}

/** The other side of the fabric. */
const OTHER_SIDE: { readonly [S in Side]: Side } = {
	rs: "ws",
	ws: "rs",
};

/** The pattern with every row changed by `change`. */
function withRows(
	pattern: ExpandedPattern,
	change: (row: ExpandedRow) => ExpandedRow,
): ExpandedPattern {
	return {
		...pattern,
		pieces: pattern.pieces.map((piece) => ({
			...piece,
			segments: piece.segments.map((segment) => ({
				...segment,
				rows: segment.rows.map(change),
			})),
		})),
	};
}

/**
 * The pattern with every pair of stitches swapped, wherever they're worked:
 * as an operation, or picked up with.
 *
 * @param pattern - The pattern.
 * @param swaps - The pairs of stitches swapped for each other.
 */
function withStitchesSwapped(
	pattern: ExpandedPattern,
	swaps: readonly (readonly [Stitch, Stitch])[],
): ExpandedPattern {
	const swapped = new Map(
		swaps.flatMap(([a, b]) => [
			[a, b],
			[b, a],
		]),
	);
	function swap(stitch: WorkStitch): WorkStitch {
		return { ...stitch, stitch: swapped.get(stitch.stitch) ?? stitch.stitch };
	}
	return withRows(pattern, (row) => ({
		...row,
		operations: row.operations.map((entry) => {
			if ("stitch" in entry) {
				return swap(entry);
			}
			if ("pickUp" in entry) {
				return { ...entry, with: swap(entry.with) };
			}
			return entry;
		}),
	}));
}

/** The pattern with every row worked from the other side, and each piece's first row on the other side. */
function withSidesFlipped(pattern: ExpandedPattern): ExpandedPattern {
	const flipped = withRows(pattern, (row) => ({
		...row,
		side: OTHER_SIDE[row.side],
	}));
	return {
		...flipped,
		pieces: flipped.pieces.map((piece) => ({
			...piece,
			firstRow: OTHER_SIDE[piece.firstRow],
		})),
	};
}

/** The example files in their first size, with their rows written out. */
const EXPANDED_EXAMPLES: readonly ExpandedPattern[] = EXAMPLE_FILES.map(
	({ pattern }) => expanded(inSize(pattern, pattern.sizes[0].slug)),
);

export {
	EXPANDED_EXAMPLES,
	expanded,
	OTHER_SIDE,
	withSidesFlipped,
	withStitchesSwapped,
};
