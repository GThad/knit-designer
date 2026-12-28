import { describe, expect, it } from "vitest";
import { evaluate, expand, knit } from "../../../../src/index.ts";
import { SWATCH } from "../../data/swatch.ts";

// The swatch, worked by hand. The cast on row is a wrong-side row: loop 0 is
// the slip knot and 1 to 3 are cast on, so after the turn loop 3 is at the
// left needle's tip. Row 1 knits 3, 2, 1 and 0 into 4 to 7, row 2 purls 7 to
// 4 into 8 to 11, and the bind off knits 11 into 12, then knits 10 to 8 into
// 13 to 15, passing the loop before each over it, and fastens off 15.

/** A loop of the swatch, as knitting makes it. */
function loop(id: number, kind: string, madeBy: string, row: number) {
	return { id, kind, stitch: madeBy, yarn: "mc", piece: 0, row };
}

/** A cast on loop's connection: pulled through the tail toward the knitter on the wrong side, so it shows a purl. */
function castOn(id: number) {
	return {
		kind: "pulled-through",
		loop: id,
		face: "purl",
		through: [{ kind: "tail" }],
	};
}

/** A loop's connection, pulled through one untwisted loop. */
function pulled(id: number, face: string, through: number) {
	return {
		kind: "pulled-through",
		loop: id,
		face,
		through: [{ kind: "loop", loop: through, twisted: false }],
	};
}

/** A stitch's event in the trace, in the main color. */
function stitch(operation: number, name: string, made: number[]) {
	return { kind: "stitch", operation, stitch: name, yarn: "mc", made };
}

describe("knit", () => {
	describe("a stockinette swatch", () => {
		it("makes every loop, in the order made", () => {
			const expanded = expand(evaluate(SWATCH, undefined));

			const { fabric } = knit(expanded);

			expect(fabric.loops).toEqual([
				loop(0, "slip-knot", "slip-knot", 0),
				loop(1, "long-tail", "long-tail-cast-on", 0),
				loop(2, "long-tail", "long-tail-cast-on", 0),
				loop(3, "long-tail", "long-tail-cast-on", 0),
				loop(4, "stitch", "k", 1),
				loop(5, "stitch", "k", 1),
				loop(6, "stitch", "k", 1),
				loop(7, "stitch", "k", 1),
				loop(8, "stitch", "p", 2),
				loop(9, "stitch", "p", 2),
				loop(10, "stitch", "p", 2),
				loop(11, "stitch", "p", 2),
				loop(12, "stitch", "k", 3),
				loop(13, "stitch", "bo-kwise", 3),
				loop(14, "stitch", "bo-kwise", 3),
				loop(15, "stitch", "bo-kwise", 3),
			]);
		});

		it("connects each loop to what it was pulled through, passed over or fastened", () => {
			const expanded = expand(evaluate(SWATCH, undefined));

			const { fabric } = knit(expanded);

			// Purls on the wrong side show a knit on the right side.
			expect(fabric.connections).toEqual([
				castOn(1),
				castOn(2),
				castOn(3),
				pulled(4, "knit", 3),
				pulled(5, "knit", 2),
				pulled(6, "knit", 1),
				pulled(7, "knit", 0),
				pulled(8, "knit", 7),
				pulled(9, "knit", 6),
				pulled(10, "knit", 5),
				pulled(11, "knit", 4),
				pulled(12, "knit", 11),
				pulled(13, "knit", 10),
				{ kind: "passed-over", loop: 12, over: 13 },
				pulled(14, "knit", 9),
				{ kind: "passed-over", loop: 13, over: 14 },
				pulled(15, "knit", 8),
				{ kind: "passed-over", loop: 14, over: 15 },
				{ kind: "fastened", loop: 15, row: 3 },
			]);
		});

		it("records each row's loops, and the loops it shows left to right on the right side", () => {
			const expanded = expand(evaluate(SWATCH, undefined));

			const { fabric } = knit(expanded);

			// Right-side rows are worked right to left. The bind off leaves
			// nothing live, so it shows the loops it made.
			expect({ pieces: fabric.pieces, rows: fabric.rows }).toEqual({
				pieces: [
					{
						index: 0,
						slug: "swatch",
						label: "",
						firstRow: "rs",
						rows: [0, 1, 2, 3],
						clips: [],
					},
				],
				rows: [
					{
						index: 0,
						piece: 0,
						segment: 0,
						segmentType: "castOn",
						number: null,
						side: "ws",
						short: false,
						loops: [0, 1, 2, 3],
						rightSideOrder: [0, 1, 2, 3],
					},
					{
						index: 1,
						piece: 0,
						segment: 1,
						segmentType: "pattern",
						number: 1,
						side: "rs",
						short: false,
						loops: [4, 5, 6, 7],
						rightSideOrder: [7, 6, 5, 4],
					},
					{
						index: 2,
						piece: 0,
						segment: 1,
						segmentType: "pattern",
						number: 2,
						side: "ws",
						short: false,
						loops: [8, 9, 10, 11],
						rightSideOrder: [8, 9, 10, 11],
					},
					{
						index: 3,
						piece: 0,
						segment: 2,
						segmentType: "bindOff",
						number: null,
						side: "rs",
						short: false,
						loops: [12, 13, 14, 15],
						rightSideOrder: [15, 14, 13, 12],
					},
				],
			});
		});

		it("traces each row: what it took from the needle, left on it, and did", () => {
			const expanded = expand(evaluate(SWATCH, undefined));

			const { trace } = knit(expanded);

			expect(trace.rows).toEqual([
				{
					segmentRow: 0,
					consumed: [],
					held: [],
					needle: [0, 1, 2, 3],
					markers: [],
					events: [
						stitch(0, "slip-knot", [0]),
						stitch(1, "long-tail-cast-on", [1]),
						stitch(2, "long-tail-cast-on", [2]),
						stitch(3, "long-tail-cast-on", [3]),
					],
				},
				{
					segmentRow: 0,
					consumed: [3, 2, 1, 0],
					held: [],
					needle: [7, 6, 5, 4],
					markers: [],
					events: [
						stitch(0, "k", [4]),
						stitch(1, "k", [5]),
						stitch(2, "k", [6]),
						stitch(3, "k", [7]),
					],
				},
				{
					segmentRow: 1,
					consumed: [7, 6, 5, 4],
					held: [],
					needle: [8, 9, 10, 11],
					markers: [],
					events: [
						stitch(0, "p", [8]),
						stitch(1, "p", [9]),
						stitch(2, "p", [10]),
						stitch(3, "p", [11]),
					],
				},
				{
					segmentRow: 0,
					consumed: [11, 10, 9, 8],
					held: [],
					needle: [],
					markers: [],
					events: [
						stitch(0, "k", [12]),
						stitch(1, "bo-kwise", [13]),
						stitch(2, "bo-kwise", [14]),
						stitch(3, "bo-kwise", [15]),
						stitch(4, "fasten-off", []),
					],
				},
			]);
		});
	});
});
