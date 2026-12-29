import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type EvaluateResult,
	type Expression,
	evaluate,
	type Pattern,
} from "../../../../src/index.ts";
import { expressionEvaluatorFor } from "../../../../src/resolve/evaluate/expressions.ts";
import {
	countsOf,
	L_PATTERNS_IN_A_SIZE,
} from "../../data/arbitraries/expressions.ts";
import type { JsonValue } from "../../data/arbitraries/json.ts";
import { hasNodes } from "../../data/arbitraries/labels.ts";
import { modified, replacingBy } from "../../data/arbitraries/modifiers.ts";
import {
	countsAt,
	L_PATTERNS_WITH_SIZES,
	PATTERNS_AND_SIZES_THEY_LACK,
	withCount,
	withUnusedFormula,
} from "../../data/arbitraries/sized-changes.ts";

/** What evaluate returns for a pattern it can't evaluate in the size. */
const INVALID = {
	ok: false,
	issues: [
		{
			rule: "evaluation/invalid",
			message: "The pattern can't be worked out in this size.",
			path: "",
		},
	],
} as const satisfies EvaluateResult;

describe("evaluate", () => {
	describe("a pattern in one of its sizes", () => {
		it.prop([L_PATTERNS_IN_A_SIZE])(
			"replaces each count in its pieces with the number it comes to, keeps the rest of the pattern but its sizes and formulas, and gives the size's definition",
			(given) => {
				const { pattern, size } = given;
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				const counted = countsOf(given).reduce<JsonValue>(
					(document, { path, value }) =>
						modified(
							document,
							path,
							// The labelled values are the pattern's counts, each one that
							// comes to a number.
							replacingBy(
								evaluateExpression(value as Expression)?.value ?? Number.NaN,
							),
						),
					pattern,
				);
				const { sizes, formulas: _, pieces: __, ...rest } = pattern;

				const result = evaluate(pattern, size);

				expect(result).toEqual({
					ok: true,
					pattern: {
						...rest,
						size: sizes.find(({ slug }) => slug === size),
						// Replacing values in a pattern with numbers leaves a pattern.
						pieces: (counted as Pattern).pieces,
					},
				});
			},
		);
	});

	describe("a pattern with a formula that can't be evaluated, which nothing refers to", () => {
		it.prop([
			L_PATTERNS_IN_A_SIZE.chain(withUnusedFormula({ divide: [1, 0] })),
		])(
			"evaluates it as it would without the formula",
			({ given: { pattern, size }, added }) => {
				const result = evaluate(added, size);

				expect(result).toEqual(evaluate(pattern, size));
			},
		);
	});

	describe("a pattern in a size it doesn't have", () => {
		it.prop([PATTERNS_AND_SIZES_THEY_LACK])(
			"reports the size, for the whole pattern",
			({ pattern, size }) => {
				const result = evaluate(pattern, size);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "size/unknown",
							message: `The pattern has no size "${size}".`,
							path: "",
						},
					],
				});
			},
		);
	});

	describe("a pattern with sizes, in none of them", () => {
		it.prop([L_PATTERNS_WITH_SIZES])(
			"reports that a size is needed, for the whole pattern",
			({ pattern }) => {
				const result = evaluate(pattern, undefined);

				expect(result).toEqual({
					ok: false,
					issues: [
						{
							rule: "size/missing",
							message: "Give one of the pattern's sizes to evaluate it in.",
							path: "",
						},
					],
				});
			},
		);
	});

	// One property for each way a count can be wrong, at any count in the
	// pieces.
	describe.each([
		[
			"that can't be worked out",
			{ round: { divide: [1, 0] }, to: 1, direction: "nearest" },
		],
		["of less than 0", { subtract: [1, 2] }],
		["of more than 1,000,000", { multiply: [1000, 1001] }],
	] as const)("a pattern with a count %s", (_, count) => {
		it.prop([
			L_PATTERNS_IN_A_SIZE.chain(withCount(count, ["count", "positive-count"])),
		])(
			"reports that it can't be evaluated, for the whole pattern",
			({ pattern, size }) => {
				const result = evaluate(pattern, size);

				expect(result).toEqual(INVALID);
			},
		);
	});

	// One property for each place a count is at least 1, so each is tried on
	// every run.
	describe.each([
		["stitches held", "hold"],
		["stitches picked up", "pickUp"],
		["an untilStitches", "untilStitches"],
	] as const)("a pattern with a count of 0 for %s", (_, parent) => {
		it.prop([
			L_PATTERNS_IN_A_SIZE.filter(
				(given) => countsAt(given, ["positive-count"], parent).length > 0,
			).chain(withCount({ subtract: [1, 1] }, ["positive-count"], parent)),
		])(
			"reports that it can't be evaluated, for the whole pattern",
			({ pattern, size }) => {
				const result = evaluate(pattern, size);

				expect(result).toEqual(INVALID);
			},
		);
	});

	// The bounds a count can be at: 0 where it can be 0, 1 where it's at least
	// 1, and 1,000,000 anywhere.
	describe.each([
		["0, where it can be 0", 0, ["count"]],
		["1, where it's at least 1", 1, ["positive-count"]],
		["1,000,000", 1_000_000, ["count", "positive-count"]],
	] as const)("a pattern with a count of %s", (_, count, kinds) => {
		it.prop([
			L_PATTERNS_IN_A_SIZE.filter((given) =>
				kinds.some((kind) => hasNodes(kind)(given)),
			).chain(withCount(count, kinds)),
		])("evaluates it", ({ pattern, size }) => {
			const result = evaluate(pattern, size);

			expect(result.ok).toBe(true);
		});
	});
});
