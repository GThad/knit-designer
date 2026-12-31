import type { CheckedPattern } from "../check/model/check.ts";
import { MAX_EXPRESSION_NUMBER } from "../file/model/schema/expressions.ts";
import type {
	Count,
	Operation,
	OperationTimes,
	Piece,
	RowEntry,
	RowTimes,
} from "../file/model/schema/types.ts";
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
 * Never throws. A pattern that can't be evaluated in the size comes back as
 * one `evaluation/invalid` issue for the whole pattern, which doesn't say
 * where or why: the size isn't one of the pattern's, a count's expression
 * can't be evaluated (see `expressionEvaluatorFor`), or a count comes to
 * less than it can be, or more than 1,000,000. A count can be 0 but for the
 * stitches held or picked up and an `untilStitches`, which are at least 1.
 * Only the counts in the pieces are worked out, and only what they refer
 * to. Every reference in them leads somewhere, as {@link check} passes only
 * such patterns.
 *
 * Each formula is evaluated at most once. A repeat's stop condition, such as
 * `untilRemaining`, keeps its kind, with its count worked out: when it stops
 * depends on the needles, which expanding the pattern works out.
 *
 * @param pattern - The pattern, as {@link check} passes it.
 * @param size - One of the pattern's size slugs.
 * @returns The pattern in that size, or the issue saying it can't be.
 */
export function evaluate(
	pattern: CheckedPattern,
	size: string,
): EvaluateResult {
	const sized = pattern.sizes.find((entry) => entry.slug === size);
	if (sized === undefined) {
		return INVALID;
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
		if (typeof times === "number") {
			return count(times, least);
		}
		switch (times.type) {
			case "untilRemaining":
				return { ...times, stitches: count(times.stitches, 0) };
			case "untilMarker":
				return { ...times, before: count(times.before, 0) };
			case "perSize":
			case "add":
			case "subtract":
			case "multiply":
			case "round":
				return count(times, least);
			default:
				return times satisfies never;
		}
	}

	function evaluateRowTimes(times: RowTimes): Evaluated<RowTimes> {
		if (typeof times === "number") {
			return count(times, 0);
		}
		switch (times.type) {
			case "untilStitches":
				return { ...times, stitches: count(times.stitches, 1) };
			case "perSize":
			case "add":
			case "subtract":
			case "multiply":
			case "round":
				return count(times, 0);
			default:
				return times satisfies never;
		}
	}

	function evaluateOperation(entry: Operation): Evaluated<Operation> {
		switch (entry.type) {
			case "repeat":
				return {
					...entry,
					operations: entry.operations.map(evaluateOperation),
					times: evaluateTimes(entry.times, 0),
				};
			case "hold":
				return { ...entry, stitches: evaluateTimes(entry.stitches, 1) };
			case "pickUp":
				return { ...entry, stitches: count(entry.stitches, 1) };
			case "work":
			case "pm":
			case "sm":
			case "rm":
			case "clip":
			case "resume":
			case "catch":
				return entry;
			default:
				return entry satisfies never;
		}
	}

	function evaluateRowEntry(entry: RowEntry): Evaluated<RowEntry> {
		switch (entry.type) {
			case "row":
				return {
					...entry,
					operations: entry.operations.map(evaluateOperation),
				};
			case "repeat":
				return {
					...entry,
					rows: entry.rows.map(evaluateRowEntry),
					times: evaluateRowTimes(entry.times),
				};
			case "cut":
				return entry;
			default:
				return entry satisfies never;
		}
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
