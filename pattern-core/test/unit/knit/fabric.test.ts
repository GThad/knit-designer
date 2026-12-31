import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { knit, type Loop, type TracedRow } from "../../../src/index.ts";
import { EXPANDED_PATTERNS } from "../data/arbitraries/expanded.ts";
import {
	connectionsOf,
	loopsThrough,
	madeBy,
	type PulledThrough,
	rowsOf,
	WITH_EXAMPLES,
} from "./utils.ts";

// Properties of the fabric knit makes: how its parts refer to each other and
// to the pattern. None works the fabric out: that would knit the pattern a
// second time.

/** What a stitch is pulled through: one or more loops or strands. */
const THROUGH_A_STITCH = /^(?:loop|strand)(?:,(?:loop|strand))*$/u;

/** The whole numbers from 0, `length` of them. */
function upTo(length: number): readonly number[] {
	return Array.from({ length }, (_, index) => index);
}

/**
 * Whether a loop is pulled through what its kind says, at most once: a slip
 * knot or a yarn over through nothing, a long-tail loop through the tail, a
 * picked-up loop through the edge or nothing, and a stitch through loops or
 * a strand.
 */
function pulledAsItsKindSays(
	loop: Loop,
	pulled: readonly PulledThrough[],
): boolean {
	const kinds = pulled.map(({ through }) =>
		through.map((each) => each.kind).join(),
	);
	switch (loop.kind) {
		case "slip-knot":
		case "yarn-over":
			return kinds.length === 0;
		case "long-tail":
			return kinds.join("|") === "tail";
		case "pick-up":
			return kinds.length === 0 || kinds.join("|") === "edge";
		case "stitch":
			return kinds.length === 1 && THROUGH_A_STITCH.test(kinds[0] ?? "");
		default:
			return loop.kind satisfies never;
	}
}

/** The loops a row made before an operation: the last is the stitch just made. */
function madeBefore(
	row: TracedRow | undefined,
	operation: number,
): readonly number[] {
	return madeBy(
		(row?.events ?? []).filter((event) => event.operation < operation),
	);
}

describe("knit", () => {
	describe("a pattern whose every row can be worked", () => {
		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"numbers each loop, row and piece by its place in its list",
			(pattern) => {
				const { fabric } = knit(pattern);

				expect({
					loops: fabric.loops.map((loop) => loop.id),
					rows: fabric.rows.map((row) => row.index),
					pieces: fabric.pieces.map((piece) => piece.index),
				}).toEqual({
					loops: upTo(fabric.loops.length),
					rows: upTo(fabric.rows.length),
					pieces: upTo(fabric.pieces.length),
				});
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"lists each loop in the row that made it and each row in its piece, in the order made",
			(pattern) => {
				const { fabric } = knit(pattern);

				expect({
					loops: fabric.rows.flatMap((row) => row.loops),
					rows: fabric.pieces.flatMap((piece) => piece.rows),
					loopRows: fabric.loops.filter(
						(loop) =>
							!fabric.rows[loop.row]?.loops.includes(loop.id) ||
							fabric.rows[loop.row]?.piece !== loop.piece,
					),
					rowPieces: fabric.rows.filter(
						(row) => !fabric.pieces[row.piece]?.rows.includes(row.index),
					),
				}).toEqual({
					loops: upTo(fabric.loops.length),
					rows: upTo(fabric.rows.length),
					loopRows: [],
					rowPieces: [],
				});
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"makes a piece for each of the pattern's and a row for each of its rows, in order, each row on its side and as short as it is",
			(pattern) => {
				const { fabric } = knit(pattern);

				expect({
					pieces: fabric.pieces.map(({ slug, label, firstRow }) => ({
						slug,
						label,
						firstRow,
					})),
					rows: fabric.rows.map(({ side, short }) => ({ side, short })),
					segments: fabric.pieces.map((piece) =>
						piece.rows.map((row) => {
							const { segment, segmentType } = fabric.rows[row] ?? {};
							return { segment, segmentType };
						}),
					),
				}).toEqual({
					pieces: pattern.pieces.map(({ slug, label, firstRow }) => ({
						slug,
						label,
						firstRow,
					})),
					rows: rowsOf(pattern).map(({ side, short }) => ({ side, short })),
					segments: pattern.pieces.map((piece) =>
						piece.segments.flatMap((segment, index) =>
							new Array(segment.rows.length).fill({
								segment: index,
								segmentType: segment.type,
							}),
						),
					),
				});
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"numbers each piece's pattern rows from 1, and no other row",
			(pattern) => {
				const { fabric } = knit(pattern);

				const numbers = fabric.pieces.map((piece) =>
					piece.rows.flatMap((row) => {
						const { segmentType, number } = fabric.rows[row] ?? {};
						return [{ pattern: segmentType === "pattern", number }];
					}),
				);

				expect(numbers).toEqual(
					numbers.map((rows) => {
						const patternRows = rows.filter((row) => row.pattern);
						return rows.map((row) => {
							if (!row.pattern) {
								return { pattern: false, number: null };
							}
							return { pattern: true, number: patternRows.indexOf(row) + 1 };
						});
					}),
				);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"pulls each loop through what its kind of loop is pulled through, at most once",
			(pattern) => {
				const { fabric } = knit(pattern);

				const pulled = Map.groupBy(
					connectionsOf(fabric, "pulled-through"),
					({ loop }) => loop,
				);

				expect(
					fabric.loops.filter(
						(loop) => !pulledAsItsKindSays(loop, pulled.get(loop.id) ?? []),
					),
				).toEqual([]);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"pulls each loop only through loops made before it, and pulls a loop through each loop at most once",
			(pattern) => {
				const { fabric } = knit(pattern);

				const pairs = loopsThrough(fabric);

				expect({
					later: pairs.filter(([loop, through]) => through >= loop),
					through: new Set(pairs.map(([, through]) => through)).size,
				}).toEqual({ later: [], through: pairs.length });
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"takes each loop off the needles at most once: pulled through, passed over or fastened off",
			(pattern) => {
				const { fabric } = knit(pattern);

				const closed = [
					...loopsThrough(fabric).map(([, through]) => through),
					...connectionsOf(fabric, "passed-over").map(({ loop }) => loop),
					...connectionsOf(fabric, "fastened").map(({ loop }) => loop),
				];

				expect(new Set(closed).size).toBe(closed.length);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"passes an earlier loop over each loop a bind off makes and over no other, and fastens off a loop in each row with a fasten off",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const passed = connectionsOf(fabric, "passed-over");

				expect({
					over: passed.map(({ over }) => over),
					earlier: passed.filter(({ loop, over }) => loop >= over),
					fastened: connectionsOf(fabric, "fastened").map(({ row }) => row),
				}).toEqual({
					over: fabric.loops
						.filter((loop) => loop.stitch.startsWith("bo-"))
						.map((loop) => loop.id),
					earlier: [],
					fastened: trace.rows.flatMap((row, index) =>
						row.events
							.filter(
								(event) =>
									event.kind === "stitch" && event.stitch === "fasten-off",
							)
							.map(() => index),
					),
				});
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"lifts each increase's strand from after the loop its row took last, toward a loop the row takes after it",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const strands = connectionsOf(fabric, "pulled-through").flatMap(
					({ loop, through }) => {
						const row = fabric.loops[loop]?.row ?? -1;
						const taken = trace.rows[row]?.consumed ?? [];
						return through.flatMap((each) => {
							if (each.kind !== "strand") {
								return [];
							}
							const [after, toward] = each.between;
							return [{ after, toward, taken }];
						});
					},
				);

				expect(
					strands.filter(
						({ after, toward, taken }) =>
							(after !== null && !taken.includes(after)) ||
							(after !== null &&
								toward !== null &&
								taken.includes(toward) &&
								taken.indexOf(toward) < taken.indexOf(after)),
					),
				).toEqual([]);
			},
		);

		it.prop([EXPANDED_PATTERNS], WITH_EXAMPLES)(
			"clips each removable marker into the loop its row made last before it",
			(pattern) => {
				const { fabric, trace } = knit(pattern);

				const clips = rowsOf(pattern).flatMap((row, index) =>
					row.operations.flatMap((entry, operation) => {
						const loop = madeBefore(trace.rows[index], operation).at(-1);
						if (!("clip" in entry) || loop === undefined) {
							return [];
						}
						return [{ slug: entry.clip.slug, loop }];
					}),
				);

				expect(fabric.pieces.flatMap((piece) => piece.clips)).toEqual(clips);
			},
		);

		it.prop([EXPANDED_PATTERNS])(
			"makes plain data, which JSON keeps as it is",
			(pattern) => {
				const knitted = knit(pattern);

				const json = JSON.parse(JSON.stringify(knitted));

				expect(json).toStrictEqual(knitted);
			},
		);
	});
});
