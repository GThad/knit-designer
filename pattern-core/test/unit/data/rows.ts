import {
	type Evaluated,
	FORMAT_VERSION,
	type Operation,
	type OperationTimes,
	type RowEntry,
	type SizedPattern,
	type SizedRow,
	type WorkStitch,
} from "../../../src/index.ts";

// Rows written out by hand, in one yarn, and patterns of them: for tests
// whose expected result is worked out from the rows they're given.

const YARN = "mc";

/**
 * A stitch, in the one yarn.
 *
 * @param name - The stitch.
 * @returns The stitch worked in the yarn.
 */
export function stitch(name: WorkStitch["stitch"]): WorkStitch {
	return { type: "work", stitch: name, yarn: YARN };
}

/**
 * A row, worked to its end.
 *
 * @param operations - What the row works, in order.
 * @returns The row.
 */
export function row(...operations: readonly Evaluated<Operation>[]): SizedRow {
	return { type: "row", operations, short: false };
}

/**
 * A row that casts on: a slip knot, then long-tail cast ons.
 *
 * @param stitches - How many stitches it casts on, at least 1.
 * @returns The row.
 */
export function castOn(stitches: number): SizedRow {
	return row(
		stitch("slip-knot"),
		...Array.from({ length: stitches - 1 }, () => stitch("long-tail-cast-on")),
	);
}

/**
 * Knits until a stop.
 *
 * @param times - The stop.
 * @returns A repeat of a knit stitch that works until the stop.
 */
export function knitUntil(
	times: Exclude<Evaluated<OperationTimes>, number>,
): Evaluated<Operation> {
	return { type: "repeat", operations: [stitch("k")], times };
}

/**
 * A pattern in one size, of pieces that each work their rows in one segment,
 * their first row on the right side.
 *
 * @param pieces - Each piece's rows, in order.
 * @returns The pattern.
 */
export function patternOf(
	...pieces: readonly (readonly Evaluated<RowEntry>[])[]
): SizedPattern {
	return {
		version: FORMAT_VERSION,
		slug: "rows",
		label: "",
		description: "",
		size: { slug: "one-size", label: "One size", measurements: {} },
		gauges: [],
		measurements: [],
		construction: "flat",
		yarns: [],
		pieces: pieces.map((rows, index) => ({
			slug: `piece-${index}`,
			label: "",
			firstRow: "rs",
			segments: [{ type: "pattern", slug: "rows", label: "", rows }],
		})),
		finishing: [],
	};
}
