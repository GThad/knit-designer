import type {
	Evaluated,
	RowEntry,
	SizedPattern,
	SizedPiece,
} from "../../../src/index.ts";
import { castOn, row, stitch } from "./rows.ts";

// Rows that can't be worked, each one way, for expanding's tests to add to
// any pattern. Each is worked in a piece of its own, after a row that casts
// on 3 stitches, so the left needle has 3 loops when it starts.

/** A marker no row places. */
const NOWHERE = "nowhere";

/** The row that casts on 3 stitches. */
const CAST_ON_THREE = castOn(3);

/** A row that places a marker after the first stitch: the left needle has 2 loops before it once turned. */
const MARKED = row(
	stitch("k"),
	{ type: "pm", marker: { slug: "m", label: "" } },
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
	holdMoreThanThere: [
		row({ type: "hold", holder: { slug: "h", label: "" }, stitches: 4 }),
	],
	increaseUntilRemaining: [
		row({
			type: "repeat",
			operations: [stitch("m1l")],
			times: { type: "untilRemaining", stitches: 0 },
		}),
	],
	increaseUntilMarker: [
		MARKED,
		row({
			type: "repeat",
			operations: [stitch("m1l")],
			times: { type: "untilMarker", marker: "m", before: 0 },
		}),
	],
	keepStitchesUntilStitches: [
		{
			type: "repeat",
			rows: [row(stitch("k"), stitch("k"), stitch("k"))],
			times: { type: "untilStitches", stitches: 4 },
		},
	],
	decreasePastRemaining: [
		row({
			type: "repeat",
			operations: [stitch("k2tog")],
			times: { type: "untilRemaining", stitches: 2 },
		}),
	],
	decreasePastMarker: [
		MARKED,
		row({
			type: "repeat",
			operations: [stitch("k2tog")],
			times: { type: "untilMarker", marker: "m", before: 1 },
		}),
	],
	increasePastStitches: [
		{
			type: "repeat",
			rows: [
				row(
					stitch("k"),
					stitch("m1l"),
					stitch("m1l"),
					stitch("k"),
					stitch("k"),
				),
			],
			times: { type: "untilStitches", stitches: 4 },
		},
	],
	slipMissingMarker: [row({ type: "sm", marker: NOWHERE })],
	removeMissingMarker: [row({ type: "rm", marker: NOWHERE })],
	repeatUntilMissingMarker: [
		row({
			type: "repeat",
			operations: [stitch("k")],
			times: { type: "untilMarker", marker: NOWHERE, before: 0 },
		}),
	],
	holdUntilMissingMarker: [
		row({
			type: "hold",
			holder: { slug: "h", label: "" },
			stitches: { type: "untilMarker", marker: NOWHERE, before: 0 },
		}),
	],
} as const satisfies Readonly<Record<string, readonly Evaluated<RowEntry>[]>>;

/**
 * The pattern with a piece added that casts on 3 stitches and works `rows`
 * after, in one segment.
 */
export function withPieceOf(
	pattern: SizedPattern,
	rows: readonly Evaluated<RowEntry>[],
): SizedPattern {
	const piece: SizedPiece = {
		slug: "broken",
		label: "",
		firstRow: "rs",
		segments: [
			{
				type: "pattern",
				slug: "broken",
				label: "",
				rows: [CAST_ON_THREE, ...rows],
			},
		],
	};
	return { ...pattern, pieces: [...pattern.pieces, piece] };
}
