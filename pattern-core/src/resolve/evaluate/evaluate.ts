import type {
	Operation,
	OperationTimes,
	Pattern,
	Piece,
	RowEntry,
} from "../../model/schema/types.ts";
import { expressionEvaluatorFor } from "./expressions.ts";
import type { Evaluated, SizedPattern } from "./model/sized.ts";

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
 * @returns The pattern in that size.
 */
export function evaluate(
	pattern: Pattern,
	size: string | undefined,
): SizedPattern {
	const evaluateExpression = expressionEvaluatorFor(pattern, size);

	function evaluateTimes(times: OperationTimes): Evaluated<OperationTimes> {
		if (typeof times === "object" && "untilRemaining" in times) {
			return { untilRemaining: evaluateExpression(times.untilRemaining) };
		}
		if (typeof times === "object" && "untilMarker" in times) {
			return {
				untilMarker: times.untilMarker,
				before: evaluateExpression(times.before),
			};
		}
		return evaluateExpression(times);
	}

	function evaluateOperation(entry: Operation): Evaluated<Operation> {
		if ("repeat" in entry) {
			return {
				repeat: entry.repeat.map(evaluateOperation),
				times: evaluateTimes(entry.times),
			};
		}
		if ("hold" in entry) {
			return { ...entry, stitches: evaluateTimes(entry.stitches) };
		}
		if ("pickUp" in entry) {
			return { ...entry, stitches: evaluateExpression(entry.stitches) };
		}
		return entry;
	}

	function evaluateRowEntry(entry: RowEntry): Evaluated<RowEntry> {
		if ("operations" in entry) {
			return { ...entry, operations: entry.operations.map(evaluateOperation) };
		}
		if (!("repeat" in entry)) {
			return entry;
		}
		const { times } = entry;
		const repeat = entry.repeat.map(evaluateRowEntry);
		if (typeof times === "object" && "untilStitches" in times) {
			return {
				repeat,
				times: { untilStitches: evaluateExpression(times.untilStitches) },
			};
		}
		return { repeat, times: evaluateExpression(times) };
	}

	function evaluatePiece(piece: Piece): Evaluated<Piece> {
		return {
			...piece,
			segments: piece.segments.map((segment) => ({
				...segment,
				rows: segment.rows.map(evaluateRowEntry),
			})),
		};
	}

	const { sizes, formulas: _, pieces, ...rest } = pattern;
	return {
		...rest,
		size: sizes.find((entry) => entry.slug === size),
		pieces: pieces.map(evaluatePiece),
	};
}
