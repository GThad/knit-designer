import type { CheckedPattern } from "../../check/model/check.ts";
import { MAX_EXPRESSION_NUMBER } from "../../model/schema/expressions.ts";
import type {
	Count,
	Operation,
	OperationTimes,
	Piece,
	RowEntry,
} from "../../model/schema/types.ts";
import { expressionEvaluatorFor } from "./expressions.ts";
import type { Evaluated, EvaluateResult } from "./model/sized.ts";

/** What evaluate returns for a pattern it can't evaluate in the size. */
const INVALID: EvaluateResult = {
	ok: false,
	issues: [
		{
			rule: "evaluation/invalid",
			message: "The pattern can't be worked out in this size.",
			path: "",
		},
	],
};

/**
 * Works out a pattern's counts in one size: every count in its pieces
 * becomes the whole number it comes to.
 *
 * @remarks
 * Never throws. A size that isn't one of the pattern's, given for a pattern
 * without sizes or not given for one with them, is an issue for the whole
 * pattern, as the size isn't in it. Otherwise, a pattern that can't be
 * evaluated in the size comes back as one `evaluation/invalid` issue for the
 * whole pattern, which doesn't say where or why: a count's expression can't
 * be evaluated, as when it adds a count and a length, divides by zero or
 * rounds a length (see `expressionEvaluatorFor`), or a count comes to less
 * than it can be, or more than 1,000,000. A count can be 0 but for the
 * stitches held or picked up and an `untilStitches`, which are at least 1.
 * Only the counts in the pieces are worked out, and only what they refer
 * to. Every reference in them leads somewhere, as {@link check} passes
 * only such patterns, but a pattern without sizes has no measurements to
 * give and no size for a perSize, so a count that uses either can't be
 * evaluated.
 *
 * Each formula is evaluated at most once. A repeat's stop condition, such as
 * `untilRemaining`, keeps its kind, with its count worked out: when it stops
 * depends on the needles, which expanding the pattern works out.
 *
 * @param pattern - The pattern, as {@link check} passes it.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns The pattern in that size, or the issue saying it can't be.
 */
export function evaluate(
	pattern: CheckedPattern,
	size: string | undefined,
): EvaluateResult {
	const sized = pattern.sizes.find((entry) => entry.slug === size);
	if (sized === undefined && size !== undefined) {
		return {
			ok: false,
			issues: [
				{
					rule: "size/unknown",
					message: `The pattern has no size "${size}".`,
					path: "",
				},
			],
		};
	}
	if (sized === undefined && pattern.sizes.length > 0) {
		return {
			ok: false,
			issues: [
				{
					rule: "size/missing",
					message: "Give one of the pattern's sizes to evaluate it in.",
					path: "",
				},
			],
		};
	}
	const evaluateExpression = expressionEvaluatorFor(pattern, size);
	let valid = true;

	/** What a count comes to, which must be at least `least`. */
	function count(expression: Count, least: number): number {
		const result = evaluateExpression(expression);
		if (
			result === undefined ||
			result.value < least ||
			result.value > MAX_EXPRESSION_NUMBER
		) {
			valid = false;
			return least;
		}
		return result.value;
	}

	function evaluateTimes(
		times: OperationTimes,
		least: number,
	): Evaluated<OperationTimes> {
		if (typeof times === "object" && "untilRemaining" in times) {
			return { untilRemaining: count(times.untilRemaining, 0) };
		}
		if (typeof times === "object" && "untilMarker" in times) {
			return {
				untilMarker: times.untilMarker,
				before: count(times.before, 0),
			};
		}
		return count(times, least);
	}

	function evaluateOperation(entry: Operation): Evaluated<Operation> {
		if ("repeat" in entry) {
			return {
				repeat: entry.repeat.map(evaluateOperation),
				times: evaluateTimes(entry.times, 0),
			};
		}
		if ("hold" in entry) {
			return { ...entry, stitches: evaluateTimes(entry.stitches, 1) };
		}
		if ("pickUp" in entry) {
			return { ...entry, stitches: count(entry.stitches, 1) };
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
				times: { untilStitches: count(times.untilStitches, 1) },
			};
		}
		return { repeat, times: count(times, 0) };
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

	const { sizes: _, formulas: __, pieces, ...rest } = pattern;
	const evaluated = pieces.map(evaluatePiece);
	if (!valid) {
		return INVALID;
	}
	return {
		ok: true,
		pattern: { ...rest, size: sized, pieces: evaluated },
	};
}
