import { fc } from "@fast-check/vitest";
import type { Operation, Pattern, RowEntry } from "../../../../src/index.ts";
import type { JsonValue } from "./json.ts";
import { modified, replacingBy } from "./modifiers.ts";
import { freshSlug, type Placement, slugsIn } from "./slugs.ts";

// Ring markers, clips and stitch holders added to a pattern's rows, for
// tests of the slugs they're placed under: few generated pieces place two
// of given kinds.

/** The operation that places a `placement` under `slug`. */
function placing(placement: Placement, slug: string): Operation {
	const definition = { slug, label: "" };
	switch (placement) {
		case "pm":
		case "clip":
			return { type: placement, marker: definition };
		case "hold":
			return { type: "hold", holder: definition, stitches: 1 };
		default:
			return placement satisfies never;
	}
}

/**
 * A row entry that has `operation`: in a row, in a row of a row repeat, or
 * in an operation repeat in a row, so it is found inside either repeat.
 */
function rowEntriesWith(operation: Operation): fc.Arbitrary<RowEntry> {
	return fc.constantFrom<RowEntry>(
		{ type: "row", operations: [operation], short: false },
		{
			type: "repeat",
			rows: [{ type: "row", operations: [operation], short: false }],
			times: 1,
		},
		{
			type: "row",
			operations: [{ type: "repeat", operations: [operation], times: 1 }],
			short: false,
		},
	);
}

/**
 * The pattern with a `placement` added to a segment of its piece at
 * `piece`, which must have one, in a row entry of its own anywhere among
 * the segment's rows, under a slug the pattern has nowhere else.
 */
function withPlacementIn(
	pattern: Pattern,
	piece: number,
	placement: Placement,
): fc.Arbitrary<Pattern> {
	const segments = pattern.pieces[piece]?.segments ?? [];
	const operation = placing(placement, freshSlug("placed", slugsIn(pattern)));
	return fc
		.tuple(fc.nat({ max: segments.length - 1 }), rowEntriesWith(operation))
		.chain(([segment, entry]) => {
			const rows = segments[segment]?.rows ?? [];
			return fc.nat({ max: rows.length }).map(
				(index) =>
					// Adding a row entry to a segment's rows leaves a pattern.
					modified(
						pattern,
						["pieces", piece, "segments", segment, "rows"],
						replacingBy([
							...rows.slice(0, index),
							entry,
							...rows.slice(index),
						] as JsonValue),
					) as Pattern,
			);
		});
}

/**
 * The pattern with one of each of `placements` added to each of its pieces
 * that has a segment, each anywhere among a segment's rows.
 */
function withPlacements(placements: readonly Placement[]) {
	return (pattern: Pattern): fc.Arbitrary<Pattern> =>
		pattern.pieces.reduce((patterns, piece, index) => {
			if (piece.segments.length === 0) {
				return patterns;
			}
			return placements.reduce(
				(each, placement) =>
					each.chain((added) => withPlacementIn(added, index, placement)),
				patterns,
			);
		}, fc.constant(pattern));
}

export { withPlacements };
