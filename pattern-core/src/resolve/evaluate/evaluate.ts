import type {
	Operation,
	OperationTimes,
	Pattern,
	Piece,
	RowEntry,
} from "../../model/schema/types.ts";
import { count, createScope } from "./expressions.ts";
import type { Scope } from "./model/expressions.ts";
import type { Evaluated, SizedPattern } from "./model/sized.ts";

function operationTimes(
	scope: Scope,
	times: OperationTimes,
): Evaluated<OperationTimes> {
	if (typeof times === "object" && "untilRemaining" in times) {
		return { untilRemaining: count(scope, times.untilRemaining) };
	}
	if (typeof times === "object" && "untilMarker" in times) {
		return {
			untilMarker: times.untilMarker,
			before: count(scope, times.before),
		};
	}
	return count(scope, times);
}

function operation(scope: Scope, entry: Operation): Evaluated<Operation> {
	if ("repeat" in entry) {
		return {
			repeat: entry.repeat.map((item) => operation(scope, item)),
			times: operationTimes(scope, entry.times),
		};
	}
	if ("hold" in entry) {
		return { ...entry, stitches: operationTimes(scope, entry.stitches) };
	}
	if ("pickUp" in entry) {
		return { ...entry, stitches: count(scope, entry.stitches) };
	}
	return entry;
}

function rowEntry(scope: Scope, entry: RowEntry): Evaluated<RowEntry> {
	if ("operations" in entry) {
		return {
			...entry,
			operations: entry.operations.map((item) => operation(scope, item)),
		};
	}
	if (!("repeat" in entry)) {
		return entry;
	}
	const { times } = entry;
	const repeat = entry.repeat.map((item) => rowEntry(scope, item));
	if (typeof times === "object" && "untilStitches" in times) {
		return {
			repeat,
			times: { untilStitches: count(scope, times.untilStitches) },
		};
	}
	return { repeat, times: count(scope, times) };
}

function piece(scope: Scope, definition: Piece): Evaluated<Piece> {
	return {
		...definition,
		segments: definition.segments.map((segment) => ({
			...segment,
			rows: segment.rows.map((entry) => rowEntry(scope, entry)),
		})),
	};
}

/**
 * Works out a pattern's counts in one size: every expression in its pieces
 * becomes the whole number it comes to.
 *
 * @remarks
 * Each formula is evaluated at most once. A repeat's stop condition, such as
 * `untilRemaining`, keeps its kind, with its count worked out: when it stops
 * depends on the needles, which expanding the pattern works out.
 *
 * The pattern is assumed to be valid: every reference resolves, units agree
 * and counts come out whole. Checking that is future work; until then, a
 * reference that doesn't resolve counts as 0, and a count that isn't whole is
 * rounded to the nearest.
 *
 * @param pattern - The pattern.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns The pattern's pieces and finishing in that size.
 */
export function evaluate(
	pattern: Pattern,
	size: string | undefined,
): SizedPattern {
	const scope = createScope(pattern, size);
	return {
		size,
		pieces: pattern.pieces.map((definition) => piece(scope, definition)),
		finishing: pattern.finishing,
	};
}
