import { describe, expect, it } from "vitest";
import { across, k, p, resolveOnly, swatch } from "./patterns.ts";

const stockinette = [{ stitches: [across(k)] }, { stitches: [across(p)] }];

describe("resolve", () => {
	it("works each row and counts stitches per segment", () => {
		const resolved = resolveOnly(swatch(stockinette, { stitches: 5 }));
		const [piece] = resolved.pieces;
		expect(piece?.patternRows).toBe(2);
		expect(piece?.segments).toEqual([
			{ rows: 0, stitches: 5 },
			{ rows: 2, stitches: 5 },
			{ rows: 0, stitches: 0 },
		]);
		// Cast on row, two pattern rows, bind off row.
		expect(resolved.rows.map((row) => row.number)).toEqual([
			undefined,
			1,
			2,
			undefined,
		]);
	});

	it("alternates sides, starting from the first row's side", () => {
		const sides = (firstRow: "rs" | "ws") =>
			resolveOnly(swatch(stockinette, { firstRow })).rows.map(
				(row) => row.side,
			);
		expect(sides("rs")).toEqual(["ws", "rs", "ws", "rs"]);
		expect(sides("ws")).toEqual(["rs", "ws", "rs", "ws"]);
	});

	it("stacks rows into levels and places each loop over its parent", () => {
		const resolved = resolveOnly(swatch(stockinette, { stitches: 3 }));
		const [castOnRow, firstRow] = resolved.rows;
		expect(resolved.rows.map((row) => row.level)).toEqual([0, 1, 2, 3]);
		expect(castOnRow?.rightSideOrder.map((loop) => loop.x)).toEqual([0, 1, 2]);
		for (const loop of firstRow?.created ?? []) {
			const [parent] = loop.parents;
			expect(parent?.kind === "loop" && parent.loop.x).toBe(loop.x);
		}
	});

	it("records a knit two together's two parents, front to back", () => {
		const resolved = resolveOnly(
			swatch([
				{ stitches: [{ operation: "k2tog", yarn: "mc" }, across(k)] },
				{ stitches: [across(p)] },
			]),
		);
		const decrease = resolved.rows[1]?.created[0];
		expect(decrease?.parents).toHaveLength(2);
		expect(resolved.pieces[0]?.segments[1]?.stitches).toBe(3);
	});

	it("lifts the running strand for an increase", () => {
		const resolved = resolveOnly(
			swatch([
				{ stitches: [k, { operation: "m1l", yarn: "mc" }, across(k)] },
				{ stitches: [across(p)] },
			]),
		);
		const increase = resolved.rows[1]?.created[1];
		expect(increase?.parents).toEqual([
			expect.objectContaining({ kind: "strand", mount: "right" }),
		]);
		expect(resolved.pieces[0]?.segments[1]?.stitches).toBe(5);
	});

	it("records ring markers by how many loops sit to their left", () => {
		const resolved = resolveOnly(
			swatch([
				{ stitches: [k, { pm: { slug: "a" } }, across(k)] },
				{
					stitches: [
						{ repeat: [p], times: { until_marker: "a" } },
						{ rm: "a" },
						p,
					],
				},
			]),
		);
		// The first row is a right-side row, worked right to left, so the
		// marker placed after one stitch is one loop from the right.
		expect(resolved.rows[1]?.markers).toEqual([3]);
		expect(resolved.rows[2]?.markers).toEqual([]);
	});

	it("leaves a short row's loops waiting, and starts the next row inside", () => {
		const resolved = resolveOnly(
			swatch([
				{ stitches: [k, k], short: true },
				{ stitches: [p, p] },
				{ stitches: [across(k)] },
				{ stitches: [across(p)] },
			]),
		);
		const [piece] = resolved.pieces;
		const [, shortRow] = resolved.rows;
		expect(shortRow?.short).toBe(true);
		expect(shortRow?.created).toHaveLength(2);
		// The short row ends inside the fabric, and the row after it starts
		// there, so neither leaves a point on the left edge.
		const leftRows = piece?.edges.left.map((point) => point.row);
		expect(leftRows).not.toContain(1);
		expect(leftRows).not.toContain(2);
	});

	it("puts held loops back reversed when resumed from the other side", () => {
		const held = resolveOnly(
			swatch([
				{
					stitches: [
						k,
						k,
						{ hold: { slug: "rest" }, stitches: { until_remaining: 0 } },
					],
				},
				{ stitches: [{ resume: "rest" }, across(p)] },
			]),
		);
		const [, first, second] = held.rows;
		expect(first?.held).toHaveLength(2);
		expect(second?.consumed.slice(0, 2)).toEqual(first?.held.toReversed());
	});

	it("derives edges: cast on loops along the bottom, bound loops along the top", () => {
		const [piece] = resolveOnly(swatch(stockinette, { stitches: 5 })).pieces;
		expect(piece?.edges.bottom).toHaveLength(5);
		expect(piece?.edges.top).toHaveLength(5);
		expect(piece?.edges.bottom.map((point) => point.x)).toEqual([
			0, 1, 2, 3, 4,
		]);
		// Every row has an end on each side.
		expect(piece?.edges.left).toHaveLength(4);
		expect(piece?.edges.right).toHaveLength(4);
	});
});
