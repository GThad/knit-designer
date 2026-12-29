import { it } from "@fast-check/vitest";
import { describe, expect } from "vitest";
import { expand, type Side, type SizedPattern } from "../../../../src/index.ts";
import {
	SIZED_PATTERNS,
	withoutCuts,
	withRepeatsWrittenOut,
} from "../../data/arbitraries/sized-patterns.ts";
import { WORKABLE_PATTERNS } from "../../data/arbitraries/workable.ts";
import { EXAMPLE_FILES } from "../../data/example-files.ts";
import { inSize } from "../../data/sized.ts";

/** The example files in their one size, for properties to try first. */
const EXAMPLES = EXAMPLE_FILES.map(({ pattern }): [SizedPattern] => [
	inSize(pattern, undefined),
]);

/** Properties that try the example files try 50 generated patterns too. */
const WITH_EXAMPLES = { examples: EXAMPLES, numRuns: 50 + EXAMPLES.length };

describe("expand", () => {
	describe("a pattern whose every row can be worked", () => {
		it.prop([WORKABLE_PATTERNS])(
			"writes out each row it works, repeats and all, and each segment's stitches at its end, and finds no issues",
			({ pattern, expanded }) => {
				const result = expand(pattern);

				expect(result).toEqual(expanded);
			},
		);

		it.prop([WORKABLE_PATTERNS.map(({ pattern }) => pattern)], WITH_EXAMPLES)(
			"finds no issues",
			(pattern) => {
				const result = expand(pattern);

				expect(result.issues).toEqual([]);
			},
		);
	});

	describe("any pattern", () => {
		it.prop([SIZED_PATTERNS], WITH_EXAMPLES)(
			"expands as it would with every repeat of a number of times written out that many times",
			(pattern) => {
				const result = expand(pattern);

				expect(result).toEqual(expand(withRepeatsWrittenOut(pattern)));
			},
		);

		it.prop([SIZED_PATTERNS])(
			"expands as it would without its cuts",
			(pattern) => {
				const result = expand(pattern);

				expect(result).toEqual(expand(withoutCuts(pattern)));
			},
		);

		it.prop([SIZED_PATTERNS], WITH_EXAMPLES)(
			"keeps its size, its finishing, and its pieces and segments, in order",
			(pattern) => {
				const result = expand(pattern);

				expect({
					size: result.size,
					finishing: result.finishing,
					pieces: result.pieces.map(({ segments, ...piece }) => ({
						...piece,
						segments: segments.map(({ type, slug, label }) => ({
							type,
							slug,
							label,
						})),
					})),
				}).toEqual({
					size: pattern.size,
					finishing: pattern.finishing,
					pieces: pattern.pieces.map(({ segments, ...piece }) => ({
						...piece,
						segments: segments.map(({ type, slug, label }) => ({
							type,
							slug,
							label,
						})),
					})),
				});
			},
		);

		it.prop([SIZED_PATTERNS], WITH_EXAMPLES)(
			"works each piece's rows on alternate sides, the first on the opposite of its first row",
			(pattern) => {
				const result = expand(pattern);

				const opposite: { readonly [S in Side]: Side } = { rs: "ws", ws: "rs" };
				expect(
					result.pieces.map((piece) =>
						piece.segments
							.flatMap((segment) => segment.rows)
							.map(({ side }) => side),
					),
				).toEqual(
					result.pieces.map((piece) =>
						piece.segments
							.flatMap((segment) => segment.rows)
							.map((_, row) => {
								if (row % 2 === 0) {
									return opposite[piece.firstRow];
								}
								return piece.firstRow;
							}),
					),
				);
			},
		);

		it.prop([SIZED_PATTERNS])(
			"reports each rule at most once in a segment, each issue an error at a segment the pattern has",
			(pattern) => {
				const result = expand(pattern);

				const places = result.issues.map(
					({ rule, piece, segment }) => `${piece} ${segment} ${rule}`,
				);
				expect({
					unique: new Set(places).size === places.length,
					errors: result.issues.every(({ severity }) => severity === "error"),
					inPattern: result.issues.every(
						({ piece, segment }) =>
							pattern.pieces[piece]?.segments[segment] !== undefined,
					),
				}).toEqual({ unique: true, errors: true, inPattern: true });
			},
		);
	});
});
