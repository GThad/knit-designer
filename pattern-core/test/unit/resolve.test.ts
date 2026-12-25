import { describe, expect, it } from "vitest";
import { across, k, p, resolveOnly, swatch } from "./patterns.ts";

const stockinette = [
	{ operations: [across(k)], short: false },
	{ operations: [across(p)], short: false },
];

describe("resolve", () => {
	describe("a stockinette swatch", () => {
		it("counts each segment's rows and the stitches it ends with", () => {
			const pattern = swatch(stockinette, { stitches: 5 });

			const [piece] = resolveOnly(pattern).pieces;

			expect(piece?.segments).toEqual([
				{ rows: 0, stitches: 5 },
				{ rows: 2, stitches: 5 },
				{ rows: 0, stitches: 0 },
			]);
		});

		it("counts its pattern rows", () => {
			const pattern = swatch(stockinette);

			const [piece] = resolveOnly(pattern).pieces;

			expect(piece?.patternRows).toBe(2);
		});

		it("lays the cast on loops out from left to right", () => {
			const pattern = swatch(stockinette, { stitches: 3 });

			const [castOn] = resolveOnly(pattern).rows;

			expect(castOn?.rightSideOrder.map((loop) => loop.x)).toEqual([0, 1, 2]);
		});

		it("numbers the pattern rows, and not the cast on or bind off", () => {
			const pattern = swatch(stockinette);

			const { rows } = resolveOnly(pattern);

			expect(rows.map((row) => row.number)).toEqual([
				undefined,
				1,
				2,
				undefined,
			]);
		});

		it.each([
			["rs", ["ws", "rs", "ws", "rs"]],
			["ws", ["rs", "ws", "rs", "ws"]],
		] as const)(
			"alternates sides, starting from a first row on the %s",
			(firstRow, sides) => {
				const pattern = swatch(stockinette, { firstRow });

				const { rows } = resolveOnly(pattern);

				expect(rows.map((row) => row.side)).toEqual(sides);
			},
		);

		it("stacks each row one level above the last", () => {
			const pattern = swatch(stockinette);

			const { rows } = resolveOnly(pattern);

			expect(rows.map((row) => row.level)).toEqual([0, 1, 2, 3]);
		});

		it("places each loop over its parent", () => {
			const pattern = swatch(stockinette, { stitches: 3 });

			const [, firstRow] = resolveOnly(pattern).rows;

			expect(
				firstRow?.created.map((loop) => {
					const [parent] = loop.parents;
					return parent?.kind === "loop" && parent.loop.x;
				}),
			).toEqual(firstRow?.created.map((loop) => loop.x));
		});

		it("puts the cast on loops along the bottom edge and the bound loops along the top", () => {
			const pattern = swatch(stockinette, { stitches: 5 });

			const [piece] = resolveOnly(pattern).pieces;

			expect({
				bottom: piece?.edges.bottom.map((point) => point.x),
				top: piece?.edges.top.length,
			}).toEqual({ bottom: [0, 1, 2, 3, 4], top: 5 });
		});

		it("gives every row an end on each side edge", () => {
			const pattern = swatch(stockinette);

			const [piece] = resolveOnly(pattern).pieces;

			expect({
				left: piece?.edges.left.map((point) => point.row),
				right: piece?.edges.right.map((point) => point.row),
			}).toEqual({ left: [0, 1, 2, 3], right: [0, 1, 2, 3] });
		});
	});

	describe("a knit two together", () => {
		const decrease = swatch([
			{
				operations: [{ stitch: "k2tog", yarn: "mc" }, across(k)],
				short: false,
			},
			{ operations: [across(p)], short: false },
		]);

		it("records the two loops it is worked through as its parents", () => {
			const [castOn, row] = resolveOnly(decrease).rows;

			// The first row is worked right to left, from the cast on's last loop.
			expect(row?.created[0]?.parents).toEqual([
				{
					kind: "loop",
					loop: castOn?.created[2],
					twisted: false,
					passedOver: false,
				},
				{
					kind: "loop",
					loop: castOn?.created[3],
					twisted: false,
					passedOver: false,
				},
			]);
		});

		it("leaves one stitch fewer", () => {
			const [piece] = resolveOnly(decrease).pieces;

			expect(piece?.segments[1]?.stitches).toBe(3);
		});
	});

	describe("a make one left", () => {
		const increase = swatch([
			{
				operations: [k, { stitch: "m1l", yarn: "mc" }, across(k)],
				short: false,
			},
			{ operations: [across(p)], short: false },
		]);

		it("lifts the running strand, mounted on the right", () => {
			const [castOn, row] = resolveOnly(increase).rows;

			// After knitting the cast on's last loop, the strand runs from it to
			// the next.
			expect(row?.created[1]?.parents).toEqual([
				{
					kind: "strand",
					between: [castOn?.created[3], castOn?.created[2]],
					mount: "right",
				},
			]);
		});

		it("leaves one stitch more", () => {
			const [piece] = resolveOnly(increase).pieces;

			expect(piece?.segments[1]?.stitches).toBe(5);
		});
	});

	describe("a ring marker", () => {
		it("is recorded by how many loops sit to its left, until it is removed", () => {
			const pattern = swatch([
				{
					operations: [k, { pm: { slug: "a", label: "" } }, across(k)],
					short: false,
				},
				{
					operations: [
						{ repeat: [p], times: { untilMarker: "a", before: 0 } },
						{ rm: "a" },
						p,
					],
					short: false,
				},
			]);

			const { rows } = resolveOnly(pattern);

			// The first row is a right-side row, worked right to left, so the
			// marker placed after one stitch is one loop from the right.
			expect(rows.slice(1, 3).map((row) => row.markers)).toEqual([[3], []]);
		});
	});

	describe("a short row", () => {
		it("leaves its loops waiting, and the next row starts inside the fabric", () => {
			const pattern = swatch([
				{ operations: [k, k], short: true },
				{ operations: [p, p], short: false },
				{ operations: [across(k)], short: false },
				{ operations: [across(p)], short: false },
			]);

			const resolved = resolveOnly(pattern);

			// Neither the short row nor the row after it reaches the left edge,
			// so neither leaves a point there.
			const [piece] = resolved.pieces;
			expect({
				created: resolved.rows[1]?.created.length,
				left: piece?.edges.left.map((point) => point.row),
			}).toEqual({ created: 2, left: [0, 3, 4, 5] });
		});
	});

	describe("stitches held and resumed from the other side", () => {
		it("puts them back on the needle reversed", () => {
			const pattern = swatch([
				{
					operations: [
						k,
						k,
						{
							hold: { slug: "rest", label: "" },
							stitches: { untilRemaining: 0 },
						},
					],
					short: false,
				},
				{ operations: [{ resume: "rest" }, across(p)], short: false },
			]);

			const [, first, second] = resolveOnly(pattern).rows;

			expect({
				held: first?.held.length,
				resumed: second?.consumed.slice(0, 2),
			}).toEqual({ held: 2, resumed: first?.held.toReversed() });
		});
	});
});
