import type { Pattern } from "../../../src/index.ts";
import { bytesOf } from "../bytes.ts";
import { EMPTY } from "../patterns.ts";

// Files for the schema tests. The schema is checked through read: each test
// gives read a file with one part of interest, and checks whether read
// accepts it. Each helper builds a file around the part it's given.

const stretch = (piece: string, edge: string) => ({
	piece,
	edge,
	from: null,
	to: null,
	reversed: false,
});

export type Rows = Pattern["pieces"][number]["segments"][number]["rows"];

/** A file with one piece, whose one segment has the given rows. */
export const withRows = (rows: unknown): Uint8Array =>
	bytesOf(
		JSON.stringify({
			...EMPTY,
			pieces: [
				{
					slug: "panel",
					label: "",
					firstRow: "rs",
					segments: [{ type: "pattern", slug: "body", label: "", rows }],
				},
			],
		}),
	);

/** A file with one gauge, knit on the given needle. */
export const withNeedle = (needle: unknown): Uint8Array =>
	bytesOf(
		JSON.stringify({
			...EMPTY,
			gauges: [
				{
					slug: "main",
					label: "",
					needle,
					stitches: 20,
					width: { value: 10, unit: "cm" },
					rows: 28,
					height: { value: 10, unit: "cm" },
				},
			],
		}),
	);

/** A file with one row of the given operation. */
export const withOperation = (operation: unknown): Uint8Array =>
	withRows([{ operations: [operation], short: false }]);

/** A file with one row repeated the given number of times. */
export const withTimes = (times: unknown): Uint8Array =>
	withRows([{ repeat: [], times }]);

/** A file with one mattress-stitched seam, changed by `seam`. */
export const withSeam = (seam: Record<string, unknown>): Uint8Array =>
	bytesOf(
		JSON.stringify({
			...EMPTY,
			finishing: [
				{
					seam: [stretch("back", "left"), stretch("front", "right")],
					yarn: "mc",
					method: "mattress-stitch",
					inset: 1,
					...seam,
				},
			],
		}),
	);

export const ARITHMETIC = ["add", "subtract", "multiply", "divide"] as const;
