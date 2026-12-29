import { fc } from "@fast-check/vitest";
import type { Operation, Pattern, RowEntry } from "../../../../src/index.ts";
import type { JsonValue } from "./json.ts";
import { modified, type Path, replacingBy } from "./modifiers.ts";
import {
	freshSlug,
	type Placement,
	placementScopes,
	slugAt,
	valueAt,
} from "./slugs.ts";

// Ring markers, clips and stitch holders added to a pattern's rows, for
// tests of the slugs they're placed under: few generated pieces place two
// of given kinds.

/** A list of instructions in a piece: of row entries or of operations, and where. */
type InstructionList =
	| { readonly of: "rows"; readonly path: Path }
	| { readonly of: "operations"; readonly path: Path };

/** The lists of operations in `operations`, at `path`, itself first. */
function operationListsIn(
	operations: readonly Operation[],
	path: Path,
): InstructionList[] {
	return [
		{ of: "operations", path },
		...operations.flatMap((operation, index) => {
			if ("repeat" in operation) {
				return operationListsIn(operation.repeat, [...path, index, "repeat"]);
			}
			return [];
		}),
	];
}

/** The lists of row entries and operations in `entries`, at `path`, itself first. */
function rowListsIn(
	entries: readonly RowEntry[],
	path: Path,
): InstructionList[] {
	return [
		{ of: "rows", path },
		...entries.flatMap((entry, index) => {
			if ("operations" in entry) {
				return operationListsIn(entry.operations, [
					...path,
					index,
					"operations",
				]);
			}
			if ("repeat" in entry) {
				return rowListsIn(entry.repeat, [...path, index, "repeat"]);
			}
			return [];
		}),
	];
}

/** The lists of row entries and operations in the rows of the piece at `piece`. */
function instructionListsIn(
	pattern: Pattern,
	piece: number,
): InstructionList[] {
	return (pattern.pieces[piece]?.segments ?? []).flatMap((segment, index) =>
		rowListsIn(segment.rows, ["pieces", piece, "segments", index, "rows"]),
	);
}

/** The operation that places a `placement` under `slug`. */
function placing(placement: Placement, slug: string): Operation {
	const definition = { slug, label: "" };
	if (placement === "pm") {
		return { pm: definition };
	}
	if (placement === "clip") {
		return { clip: definition };
	}
	return { hold: definition, stitches: 1 };
}

/**
 * The pattern with `placement` added to the rows of its piece at `piece`,
 * which must have a segment, anywhere in them: in a list of operations, or
 * in a row of its own. Its slug is one no placement in the piece has.
 */
function withPlacementIn(
	pattern: Pattern,
	piece: number,
	placement: Placement,
): fc.Arbitrary<Pattern> {
	const taken = new Set(
		(placementScopes(pattern)[piece] ?? []).map(({ path }) =>
			slugAt(pattern, path),
		),
	);
	const operation = placing(placement, freshSlug("placed", taken));
	return fc
		.constantFrom(...instructionListsIn(pattern, piece))
		.chain((list) => {
			// A path to a list of instructions leads to one.
			const items = valueAt(pattern, list.path) as readonly JsonValue[];
			let item: JsonValue = operation;
			if (list.of === "rows") {
				item = { operations: [operation], short: false };
			}
			return fc.nat({ max: items.length }).map(
				(index) =>
					// Adding an instruction to a list of them leaves a pattern.
					modified(
						pattern,
						list.path,
						replacingBy([
							...items.slice(0, index),
							item,
							...items.slice(index),
						]),
					) as Pattern,
			);
		});
}

/** Whether a pattern has a piece with a segment, which placements can be added to. */
function hasSegments(pattern: Pattern): boolean {
	return pattern.pieces.some((piece) => piece.segments.length > 0);
}

/**
 * The pattern, which must have a segment, with one of each of `placements`
 * added to the rows of one of its pieces, each anywhere in them.
 */
function withPlacements(placements: readonly Placement[]) {
	return (pattern: Pattern): fc.Arbitrary<Pattern> => {
		const pieces = pattern.pieces.flatMap((piece, index) => {
			if (piece.segments.length === 0) {
				return [];
			}
			return [index];
		});
		return fc
			.constantFrom(...pieces)
			.chain((piece) =>
				placements.reduce(
					(patterns, placement) =>
						patterns.chain((each) => withPlacementIn(each, piece, placement)),
					fc.constant(pattern),
				),
			);
	};
}

export { hasSegments, withPlacements };
