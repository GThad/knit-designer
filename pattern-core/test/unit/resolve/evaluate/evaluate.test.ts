import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import {
	type Expression,
	evaluate,
	type Pattern,
} from "../../../../src/index.ts";
import { expressionEvaluatorFor } from "../../../../src/resolve/evaluate/expressions.ts";
import { PATTERNS_IN_A_SIZE } from "../../data/arbitraries/expressions.ts";
import type { JsonValue } from "../../data/arbitraries/json.ts";
import { nodesOf } from "../../data/arbitraries/labels.ts";
import { modified, replacingBy } from "../../data/arbitraries/modifiers.ts";

describe("evaluate", () => {
	describe("a pattern in one of its sizes", () => {
		it.prop([PATTERNS_IN_A_SIZE])(
			"replaces each count in its pieces with the number its expression comes to, and keeps the rest of them",
			(given) => {
				const { pattern, size } = given;
				const evaluateExpression = expressionEvaluatorFor(pattern, size);
				const counted = nodesOf("expression", given).reduce<JsonValue>(
					(document, { path, value }) =>
						modified(
							document,
							path,
							// The labelled values are the pattern's expressions.
							replacingBy(evaluateExpression(value as Expression)),
						),
					pattern,
				);

				const sized = evaluate(pattern, size);

				// Replacing values in a pattern with numbers leaves a pattern.
				expect(sized.pieces).toEqual((counted as Pattern).pieces);
			},
		);

		it.prop([PATTERNS_IN_A_SIZE])(
			"keeps everything but its pieces, sizes and formulas as it is, with the size's definition",
			({ pattern, size }) => {
				const { sizes, formulas: _, pieces: __, ...rest } = pattern;

				const { pieces: ___, ...sized } = evaluate(pattern, size);

				expect(sized).toEqual({
					...rest,
					size: sizes.find(({ slug }) => slug === size),
				});
			},
		);
	});
});
