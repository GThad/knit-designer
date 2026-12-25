import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { type ResolvedPattern, resolve } from "../../../src/index.ts";
import { EXAMPLE_FILES, exampleFilePattern } from "../data/example-files.ts";
import { RESOLVED, type ResolvedSummary } from "../data/resolved/index.ts";

/** The reference digest rounds positions to millionths. */
const PRECISION = 1e6;
const DIGEST_LENGTH = 16;

const round = (value: number): number =>
	Math.round(value * PRECISION) / PRECISION;

// The reference engine's names for edge point kinds.
const pointKinds = { "row-end": "row end", stitch: "stitch", bound: "bound" };

/** The same details the reference digest was made from, in the same shape. */
const layoutDigest = (resolved: ResolvedPattern): string => {
	const details = {
		loops: resolved.loops.map((loop) => [
			loop.id,
			loop.row,
			round(loop.x),
			loop.level,
			loop.bound,
			loop.fastened,
			loop.parents.length,
			loop.children.length,
		]),
		rows: resolved.rows.map((row) => [
			row.index,
			row.side,
			row.level,
			row.number ?? null,
			row.rightSideOrder.map((loop) => loop.id).join(","),
			row.markers.join(","),
			row.consumed.length,
			row.held.length,
			row.slips.size,
			row.events.length,
		]),
		edges: resolved.pieces.map((piece) =>
			Object.fromEntries(
				Object.entries(piece.edges).map(([edge, points]) => [
					edge,
					points.map((point) => [
						point.row,
						round(point.x),
						round(point.y),
						pointKinds[point.kind],
					]),
				]),
			),
		),
		seams: resolved.seams.map((seam) =>
			seam.pairs.map(([a, b]) => [
				round(a.x),
				round(a.y),
				round(b.x),
				round(b.y),
			]),
		),
	};
	return createHash("sha256")
		.update(JSON.stringify(details))
		.digest("hex")
		.slice(0, DIGEST_LENGTH);
};

/** A resolved pattern summed up, as the expected results are. */
const summarize = (resolved: ResolvedPattern): ResolvedSummary => ({
	size: resolved.size ?? null,
	loops: resolved.loops.length,
	pieces: resolved.pieces.map((piece) => ({
		slug: piece.slug,
		rows: piece.rows.length,
		patternRows: piece.patternRows,
		segments: piece.segments.map(
			(segment) => [segment.rows, segment.stitches] as const,
		),
		edges: {
			left: piece.edges.left.length,
			right: piece.edges.right.length,
			top: piece.edges.top.length,
			bottom: piece.edges.bottom.length,
		},
		markers: [...piece.markers.keys()],
	})),
	seams: resolved.seams.map(
		(seam) =>
			[
				seam.points[0].length,
				seam.points[1].length,
				seam.pairs.length,
			] as const,
	),
	layout: layoutDigest(resolved),
});

/** Resolves a pattern in every size, or once for no size if it has none. */
const resolveEverySize = (name: string): ResolvedPattern[] => {
	const pattern = exampleFilePattern(name);
	const sizes: (string | undefined)[] = pattern.sizes.map((size) => size.slug);
	if (sizes.length === 0) {
		sizes.push(undefined);
	}
	return sizes.map((size) => resolve(pattern, size));
};

describe("resolve", () => {
	describe("the example patterns", () => {
		it("each have a reference result", () => {
			const byName = (a: string, b: string) => a.localeCompare(b);

			const names = Object.keys(RESOLVED).toSorted(byName);

			expect(names).toEqual(EXAMPLE_FILES.toSorted(byName));
		});

		it.each(EXAMPLE_FILES)(
			"match the reference engine in every size: %s",
			(name) => {
				const resolved = resolveEverySize(name);

				expect(resolved.map(summarize)).toEqual(RESOLVED[name]);
			},
		);

		it.each(EXAMPLE_FILES)("have no issues in any size: %s", (name) => {
			const resolved = resolveEverySize(name);

			expect(resolved.flatMap((each) => each.issues)).toEqual([]);
		});
	});
});
