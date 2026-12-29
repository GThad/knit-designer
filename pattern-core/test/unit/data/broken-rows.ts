import type {
	Evaluated,
	Operation,
	RowEntry,
	SizedPattern,
	SizedPiece,
	WorkStitch,
} from "../../../src/index.ts";

// Rows that can't be worked, each one way, for expanding's tests to add to
// a workable pattern. Each is worked in a piece of its own, after a row that
// casts on 3 stitches, so the left needle has 3 loops when it starts.

const YARN = "mc";

function stitch(name: WorkStitch["stitch"]): WorkStitch {
	return { stitch: name, yarn: YARN };
}

function row(...operations: Evaluated<Operation>[]): Evaluated<RowEntry> {
	return { operations, short: false };
}

/** A marker no row places. */
const NOWHERE = "nowhere";

/** The row that casts on 3 stitches. */
const CAST_ON_THREE = row(
	stitch("slip-knot"),
	stitch("long-tail-cast-on"),
	stitch("long-tail-cast-on"),
);

/** A row that places a marker after the first stitch: the left needle has 2 loops before it once turned. */
const MARKED = row(
	stitch("k"),
	{ pm: { slug: "m", label: "" } },
	stitch("k"),
	stitch("k"),
);

/** Rows that can't be worked, by what's wrong with them. */
export const BROKEN_ROWS = {
	knitPastTheEnd: [row(stitch("k"), stitch("k"), stitch("k"), stitch("k"))],
	decreasePastTheEnd: [row(stitch("k"), stitch("k"), stitch("k2tog"))],
	slipPastTheEnd: [
		row(stitch("k"), stitch("k"), stitch("k"), stitch("sl1p-wyif")),
	],
	knitIntoMarker: [MARKED, row(stitch("k"), stitch("k"), stitch("k"))],
	slipIntoMarker: [MARKED, row(stitch("k"), stitch("k"), stitch("sl1p-wyif"))],
	bindOffFirst: [row(stitch("bo-kwise"))],
	fastenOffBare: [row(stitch("fasten-off"))],
	holdMoreThanThere: [row({ hold: { slug: "h", label: "" }, stitches: 4 })],
	increaseUntilRemaining: [
		row({ repeat: [stitch("m1l")], times: { untilRemaining: 0 } }),
	],
	increaseUntilMarker: [
		MARKED,
		row({ repeat: [stitch("m1l")], times: { untilMarker: "m", before: 0 } }),
	],
	keepStitchesUntilStitches: [
		{
			repeat: [row(stitch("k"), stitch("k"), stitch("k"))],
			times: { untilStitches: 4 },
		},
	],
	decreasePastRemaining: [
		row({ repeat: [stitch("k2tog")], times: { untilRemaining: 2 } }),
	],
	decreasePastMarker: [
		MARKED,
		row({ repeat: [stitch("k2tog")], times: { untilMarker: "m", before: 1 } }),
	],
	increasePastStitches: [
		{
			repeat: [
				row(
					stitch("k"),
					stitch("m1l"),
					stitch("m1l"),
					stitch("k"),
					stitch("k"),
				),
			],
			times: { untilStitches: 4 },
		},
	],
	slipMissingMarker: [row({ sm: NOWHERE })],
	removeMissingMarker: [row({ rm: NOWHERE })],
	repeatUntilMissingMarker: [
		row({ repeat: [stitch("k")], times: { untilMarker: NOWHERE, before: 0 } }),
	],
	holdUntilMissingMarker: [
		row({
			hold: { slug: "h", label: "" },
			stitches: { untilMarker: NOWHERE, before: 0 },
		}),
	],
} as const satisfies Readonly<Record<string, readonly Evaluated<RowEntry>[]>>;

/**
 * The pattern with a piece added that casts on 3 stitches and works `rows`
 * after, in one segment, and then each of `more` in a segment of its own.
 */
export function withPieceOf(
	pattern: SizedPattern,
	rows: readonly Evaluated<RowEntry>[],
	...more: (readonly Evaluated<RowEntry>[])[]
): SizedPattern {
	const piece: SizedPiece = {
		slug: "broken",
		label: "",
		firstRow: "rs",
		segments: [[CAST_ON_THREE, ...rows], ...more].map((segmentRows, index) => ({
			type: "pattern",
			slug: `broken-${index}`,
			label: "",
			rows: segmentRows,
		})),
	};
	return { ...pattern, pieces: [...pattern.pieces, piece] };
}
