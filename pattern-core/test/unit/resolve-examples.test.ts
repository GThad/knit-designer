import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	type Pattern,
	type ResolvedPattern,
	read,
	resolve,
} from "../../src/index.ts";

// reference-results.json holds what the reference engine (the simulator in
// docs/spec.html, which this library's resolver is ported from; that page has
// since been deleted from docs/, and git history keeps it) derives from
// each example in each size. `layout` is a digest of every loop's position,
// every row and every edge point and seam pair, so any change to the layout
// shows up; the other fields say roughly what changed.

const examplesDir = join(import.meta.dirname, "../fixtures/examples");
const reference: Record<string, unknown[]> = JSON.parse(
	readFileSync(join(import.meta.dirname, "fixtures/reference-results.json"), {
		encoding: "utf8",
	}),
);

const load = (name: string): Pattern => {
	const result = read(readFileSync(join(examplesDir, `${name}.json`)));
	if (!result.ok) {
		throw new Error(`${name} can't be read`);
	}
	return result.pattern;
};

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

const summarize = (resolved: ResolvedPattern) => ({
	size: resolved.size ?? null,
	loops: resolved.loops.length,
	pieces: resolved.pieces.map((piece) => ({
		slug: piece.slug,
		rows: piece.rows.length,
		patternRows: piece.patternRows,
		segments: piece.segments.map((segment) => [segment.rows, segment.stitches]),
		edges: Object.fromEntries(
			Object.entries(piece.edges).map(([edge, points]) => [
				edge,
				points.length,
			]),
		),
		markers: [...piece.markers.keys()],
	})),
	seams: resolved.seams.map((seam) => [
		seam.points[0].length,
		seam.points[1].length,
		seam.pairs.length,
	]),
	layout: layoutDigest(resolved),
});

const examples = readdirSync(examplesDir)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

describe("resolve on the example patterns", () => {
	it("has a reference result for every example", () => {
		const byName = (a: string, b: string) => a.localeCompare(b);
		expect(Object.keys(reference).toSorted(byName)).toEqual(
			examples.toSorted(byName),
		);
	});

	it.each(examples)("%s matches the reference engine in every size", (name) => {
		const pattern = load(name);
		// A pattern without sizes resolves once, for no size.
		const sizes: (string | undefined)[] = pattern.sizes.map(
			(size) => size.slug,
		);
		if (sizes.length === 0) {
			sizes.push(undefined);
		}
		const resolved = sizes.map((size) => resolve(pattern, size));
		expect(resolved.map(summarize)).toEqual(reference[name]);
		expect(resolved.flatMap((each) => each.issues)).toEqual([]);
	});
});
