import { isDeepStrictEqual } from "node:util";
import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type ExpandResult,
	expand,
	type Side,
	type SizedPattern,
	type SizedPiece,
} from "../../../src/index.ts";
import {
	outermostStopCount,
	SIZED_PATTERNS,
	withoutCuts,
	withRepeatsWrittenOut,
	withStopCounted,
} from "../data/arbitraries/sized-patterns.ts";
import {
	COUNTED_PATTERNS,
	WORKABLE_PATTERNS,
} from "../data/arbitraries/workable.ts";
import { EXAMPLE_FILES } from "../data/example-files.ts";
import { castOn, knitUntil, patternOf, row, stitch } from "../data/rows.ts";
import { inSize } from "../data/sized.ts";

/** The example files in their one size, for properties to try first. */
const EXAMPLES = EXAMPLE_FILES.map(({ pattern }): [SizedPattern] => [
	inSize(pattern, pattern.sizes[0].slug),
]);

/** Properties that try the example files try 50 generated patterns too. */
const WITH_EXAMPLES = { examples: EXAMPLES, numRuns: 50 + EXAMPLES.length };

/** The most times a stop is tried as worked, more than any generated pattern's stop works. */
const MOST_PASSES = 100;

/** What expand returns for a pattern it can't expand. */
const INVALID = {
	ok: false,
	issues: [
		{
			rule: "expansion/invalid",
			message: "A row of the pattern can't be worked.",
			path: "",
		},
	],
} as const satisfies ExpandResult;

const OPPOSITE: { readonly [S in Side]: Side } = { rs: "ws", ws: "rs" };

/** Whether some number of times up to MOST_PASSES, in place of the stop at `at`, expands as `result`. */
function countedLike(
	pattern: SizedPattern,
	at: number,
	result: ExpandResult,
): boolean {
	for (let times = 0; times <= MOST_PASSES; times += 1) {
		if (
			isDeepStrictEqual(expand(withStopCounted(pattern, at, times)), result)
		) {
			return true;
		}
	}
	return false;
}

/**
 * A piece's rows, segment by segment, without its cuts, each on its side:
 * its cast on row on the opposite of its first row, then alternately.
 */
function rowsOnAlternateSides(piece: SizedPiece) {
	let rowsBefore = 0;
	return piece.segments.map((segment) =>
		segment.rows.flatMap((entry) => {
			if (entry.type !== "row") {
				return [];
			}
			let side = piece.firstRow;
			if (rowsBefore % 2 === 0) {
				side = OPPOSITE[piece.firstRow];
			}
			rowsBefore += 1;
			return [{ ...entry, side }];
		}),
	);
}

/** The segments of each piece of an expansion, as `expect` sees them. */
function segmentsOf(result: ExpandResult) {
	const pieces = (result.ok && result.pattern.pieces) || [];
	return pieces.map((piece) => piece.segments);
}

describe("expand", () => {
	describe("a pattern whose every row can be worked", () => {
		it.prop([WORKABLE_PATTERNS], WITH_EXAMPLES)("expands it", (pattern) => {
			const result = expand(pattern);

			expect(result.ok).toBe(true);
		});

		it.prop([WORKABLE_PATTERNS], WITH_EXAMPLES)(
			"keeps everything in it but its rows, which it writes out",
			(pattern) => {
				const result = expand(pattern);

				expect({
					...result,
					pattern: {
						...(result.ok && result.pattern),
						pieces: ((result.ok && result.pattern.pieces) || []).map(
							(piece) => ({
								...piece,
								segments: piece.segments.map(
									({ rows: _, stitches: __, ...segment }) => segment,
								),
							}),
						),
					},
				}).toEqual({
					ok: true,
					pattern: {
						...pattern,
						pieces: pattern.pieces.map((piece) => ({
							...piece,
							segments: piece.segments.map(
								({ rows: _, ...segment }) => segment,
							),
						})),
					},
				});
			},
		);

		// Not over the example files: their stops work too many times to try
		// every number of times up to.
		it.prop([WORKABLE_PATTERNS])(
			"expands each repeat or hold that stops by a count as the same one worked a number of times",
			(pattern) => {
				const written = withRepeatsWrittenOut(pattern);
				const result = expand(written);

				const stops = Array.from(
					{ length: outermostStopCount(written) },
					(_, at) => at,
				);
				expect(stops.map((at) => countedLike(written, at, result))).toEqual(
					stops.map(() => true),
				);
			},
		);
	});

	describe("a pattern whose every repeat and hold is a number of times", () => {
		it.prop([COUNTED_PATTERNS])(
			"writes out its rows as they are, with every repeat written out, on alternate sides",
			(pattern) => {
				const written = withRepeatsWrittenOut(pattern);

				const result = expand(pattern);

				expect(
					segmentsOf(result).map((segments) =>
						segments.map(({ rows }) => rows),
					),
				).toEqual(written.pieces.map(rowsOnAlternateSides));
			},
		);
	});

	describe("any pattern", () => {
		it.prop([SIZED_PATTERNS], WITH_EXAMPLES)(
			"expands, or reports that a row can't be worked, for the whole pattern",
			(pattern) => {
				const result = expand(pattern);

				// The one issue when it doesn't expand, and none when it does.
				const issues = (!result.ok && result.issues) || [];
				expect(issues).toEqual((!result.ok && INVALID.issues) || []);
			},
		);

		it.prop([SIZED_PATTERNS], WITH_EXAMPLES)(
			"expands as it would with every repeat of a number of times written out that many times",
			(pattern) => {
				const result = expand(pattern);

				expect(result).toEqual(expand(withRepeatsWrittenOut(pattern)));
			},
		);

		it.prop([SIZED_PATTERNS])(
			"expands as it would without its cuts",
			(pattern) => {
				const result = expand(pattern);

				expect(result).toEqual(expand(withoutCuts(pattern)));
			},
		);
	});

	// How many times each stop works, and the stitches each segment ends
	// with, in patterns small enough to count by hand.
	describe("a pattern that decreases until 4 stitches remain of 10", () => {
		it("works 3 decreases, and ends with 7 stitches", () => {
			const pattern = patternOf([
				castOn(10),
				row(
					{
						type: "repeat",
						operations: [stitch("k2tog")],
						times: { type: "untilRemaining", stitches: 4 },
					},
					knitUntil({ type: "untilRemaining", stitches: 0 }),
				),
			]);

			const result = expand(pattern);

			expect(segmentsOf(result)[0]?.[0]).toMatchObject({
				rows: [
					{},
					{
						side: "rs",
						operations: [
							...Array.from({ length: 3 }, () => stitch("k2tog")),
							...Array.from({ length: 4 }, () => stitch("k")),
						],
					},
				],
				stitches: 7,
			});
		});
	});

	describe("a pattern that knits until 1 stitch is left before a marker", () => {
		it("knits 3 of the 4 stitches before it", () => {
			// Cast on 2, a marker, then 4: turned, the 4 come first.
			const marked = row(
				stitch("slip-knot"),
				stitch("long-tail-cast-on"),
				{ type: "pm", marker: { slug: "m", label: "" } },
				...Array.from({ length: 4 }, () => stitch("long-tail-cast-on")),
			);
			const pattern = patternOf([
				marked,
				row(
					knitUntil({ type: "untilMarker", marker: "m", before: 1 }),
					stitch("p"),
					{ type: "sm", marker: "m" },
					knitUntil({ type: "untilRemaining", stitches: 0 }),
				),
			]);

			const result = expand(pattern);

			expect(segmentsOf(result)[0]?.[0]?.rows[1]?.operations).toEqual([
				...Array.from({ length: 3 }, () => stitch("k")),
				stitch("p"),
				{ type: "sm", marker: "m" },
				stitch("k"),
				stitch("k"),
			]);
		});
	});

	describe("a pattern that repeats a decrease row until 5 stitches of 8", () => {
		it("works 3 rows, each a stitch shorter", () => {
			const pattern = patternOf([
				castOn(8),
				{
					type: "repeat",
					rows: [
						row(
							stitch("k2tog"),
							knitUntil({ type: "untilRemaining", stitches: 0 }),
						),
					],
					times: { type: "untilStitches", stitches: 5 },
				},
			]);

			const result = expand(pattern);

			expect(segmentsOf(result)[0]?.[0]).toMatchObject({
				rows: [
					{},
					...[6, 5, 4].map((knits) => ({
						operations: [
							stitch("k2tog"),
							...Array.from({ length: knits }, () => stitch("k")),
						],
					})),
				],
				stitches: 5,
			});
		});
	});

	describe("a pattern that holds stitches until 2 remain of 5, and resumes them in its next piece", () => {
		it("holds 3, and knits the 3 it resumes", () => {
			const pattern = patternOf(
				[
					castOn(5),
					row(
						{
							type: "hold",
							holder: { slug: "h", label: "" },
							stitches: { type: "untilRemaining", stitches: 2 },
						},
						knitUntil({ type: "untilRemaining", stitches: 0 }),
					),
				],
				[
					row(
						{ type: "resume", holder: "h" },
						knitUntil({ type: "untilRemaining", stitches: 0 }),
					),
				],
			);

			const result = expand(pattern);

			expect(segmentsOf(result)).toMatchObject([
				[
					{
						rows: [
							{},
							{
								operations: [
									{
										type: "hold",
										holder: { slug: "h", label: "" },
										stitches: 3,
									},
									stitch("k"),
									stitch("k"),
								],
							},
						],
						stitches: 2,
					},
				],
				[
					{
						rows: [
							{
								operations: [
									{ type: "resume", holder: "h" },
									stitch("k"),
									stitch("k"),
									stitch("k"),
								],
							},
						],
						stitches: 3,
					},
				],
			]);
		});
	});

	describe("a pattern that binds off its 3 stitches and fastens off", () => {
		it("ends with no stitches", () => {
			const pattern = patternOf([
				castOn(3),
				row(
					stitch("k"),
					stitch("bo-kwise"),
					stitch("bo-kwise"),
					stitch("fasten-off"),
				),
			]);

			const result = expand(pattern);

			expect(segmentsOf(result)[0]?.[0]?.stitches).toBe(0);
		});
	});
});
