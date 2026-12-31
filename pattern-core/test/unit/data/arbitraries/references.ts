import { fc } from "@fast-check/vitest";
import type { ReferredKind } from "../../../../src/check/model/references.ts";
import type { Count, Expression, Pattern } from "../../../../src/index.ts";
import {
	COUNT_ONEOF_CONSTRAINTS,
	countsOf,
	expressionsOver,
	freeSlugsIn,
	LENGTHS,
	lPatternsWithCounts,
	type References,
	type SizedGiven,
	withEachSize,
} from "./expressions.ts";
import type { JsonValue } from "./json.ts";
import { modified, replacingBy } from "./modifiers.ts";
import { DIRECTIONS, MULTIPLES, wholeNumbersFrom } from "./patterns.ts";

// Patterns whose references all lead somewhere, which check passes, with
// references in their pieces' counts as well as their formulas, and the
// same patterns with one reference changed so that it leads nowhere, or one
// of their sizes changed so that it doesn't give their measurements.

/**
 * Counts of at least `least` that can refer to anything in `references`:
 * whole numbers, perSizes with an entry for each size, arithmetic on counts,
 * and rounds of any expression. Few come to a count evaluating allows.
 */
function countsReferringTo(
	references: References,
	least: number,
): fc.Arbitrary<Count> {
	// letrec types its arbitraries only for a type with an index signature.
	return fc.letrec<{ count: Count; least: Count } & Record<string, unknown>>(
		(tie) => {
			const pairs = fc.tuple(tie("count"), tie("count"));
			const branches = [
				fc.record({ type: fc.constant("add"), terms: pairs }),
				fc.record({ type: fc.constant("subtract"), terms: pairs }),
				fc.record({ type: fc.constant("multiply"), terms: pairs }),
				fc.record({
					type: fc.constant("round"),
					expression: expressionsOver(references),
					to: MULTIPLES,
					direction: DIRECTIONS,
				}),
			];
			/** perSizes with an entry for each size from `entries`. */
			function perSizesOf(entries: fc.Arbitrary<Count>): fc.Arbitrary<Count> {
				return fc.record({
					type: fc.constant("perSize"),
					values: fc.record(
						Object.fromEntries(references.sizes.map((size) => [size, entries])),
					),
				});
			}
			return {
				count: fc.oneof(
					COUNT_ONEOF_CONSTRAINTS,
					wholeNumbersFrom(0),
					perSizesOf(tie("count")),
					...branches,
				),
				least: fc.oneof(
					COUNT_ONEOF_CONSTRAINTS,
					wholeNumbersFrom(least),
					perSizesOf(tie("least")),
					...branches,
				),
			};
		},
	).least;
}

/**
 * Patterns whose references all lead somewhere, in any of the places an
 * expression can be: each formula's and each count's in their pieces. Each
 * count is labelled, as in {@link lPatternsWithCounts}.
 */
const L_RESOLVING_PATTERNS: fc.Arbitrary<SizedGiven> =
	lPatternsWithCounts(countsReferringTo);

/** Patterns whose references all lead somewhere: what check passes. */
const RESOLVING_PATTERNS: fc.Arbitrary<Pattern> = L_RESOLVING_PATTERNS.map(
	({ pattern }) => pattern,
);

/**
 * The pattern with `expression` put in one place: in place of a formula's
 * expression, or inside a round in place of a count of its pieces.
 */
function withExpression(
	given: SizedGiven,
	expression: Expression,
): fc.Arbitrary<Pattern> {
	const places = [
		...given.pattern.formulas.map((_, index) => ({
			path: ["formulas", index, "expression"],
			replacement: expression,
		})),
		...countsOf(given).map(({ path }) => ({
			path,
			replacement: {
				type: "round",
				expression,
				to: 1,
				direction: "nearest",
			},
		})),
	];
	return fc.constantFrom(...places).map(
		({ path, replacement }) =>
			// Putting an expression in an expression's place leaves a pattern.
			modified(
				given.pattern,
				path,
				replacingBy(replacement as JsonValue),
			) as Pattern,
	);
}

/**
 * A pattern with a reference to a `kind` of definition it doesn't define put
 * in one place ({@link withExpression}). A gauge's reference is to its
 * stitches.
 */
function withUndefinedReference(kind: ReferredKind): fc.Arbitrary<Pattern> {
	return L_RESOLVING_PATTERNS.chain((given) =>
		freeSlugsIn(given.pattern).chain((slug) => {
			let reference: Expression = { type: "formula", slug };
			if (kind === "measurement") {
				reference = { type: "measurement", slug };
			} else if (kind === "gauge") {
				reference = { type: "gauge", slug, of: "stitches" };
			}
			return withExpression(given, reference);
		}),
	);
}

/**
 * A pattern with `length` formulas added after its own, each referring to
 * the next and the last to the first, so that they loop: one that refers to
 * itself, or two that refer to each other. Nothing else refers to them.
 */
function withLoopOfFormulas(length: number): fc.Arbitrary<Pattern> {
	return RESOLVING_PATTERNS.chain((pattern) =>
		fc
			.uniqueArray(freeSlugsIn(pattern), {
				minLength: length,
				maxLength: length,
			})
			.map((slugs) => ({
				...pattern,
				formulas: [
					...pattern.formulas,
					...slugs.map((slug, index) => ({
						slug,
						label: "",
						expression: {
							type: "formula" as const,
							slug: slugs[(index + 1) % length] ?? slug,
						},
					})),
				],
			})),
	);
}

/**
 * A pattern with a perSize put in one place ({@link withExpression}) that
 * has an entry for each of its sizes but one.
 */
const PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE: fc.Arbitrary<Pattern> =
	L_RESOLVING_PATTERNS.chain((given) =>
		fc.constantFrom(...given.pattern.sizes).chain(({ slug: size }) =>
			withExpression(given, {
				type: "perSize",
				values: Object.fromEntries(
					given.pattern.sizes
						.filter(({ slug }) => slug !== size)
						.map(({ slug }) => [slug, 1]),
				),
			}),
		),
	);

/**
 * A pattern with a perSize put in one place ({@link withExpression}) that
 * has an entry for each of its sizes and one for a size it doesn't have.
 */
const PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK: fc.Arbitrary<Pattern> =
	L_RESOLVING_PATTERNS.chain((given) =>
		freeSlugsIn(given.pattern).chain((size) =>
			withExpression(given, {
				type: "perSize",
				values: Object.fromEntries([
					...given.pattern.sizes.map(({ slug }) => [slug, 1]),
					[size, 1],
				]),
			}),
		),
	);

/**
 * A pattern with one of its sizes' measurements changed by `change`, which
 * takes the pattern and gives the change, an arbitrary of new measurements
 * from the old.
 */
function withSizeMeasurements(
	patterns: fc.Arbitrary<Pattern>,
	change: (
		pattern: Pattern,
	) => fc.Arbitrary<
		(measurements: Pattern["sizes"][number]["measurements"]) => object
	>,
): fc.Arbitrary<Pattern> {
	return patterns.chain((pattern) =>
		fc
			.tuple(fc.nat({ max: pattern.sizes.length - 1 }), change(pattern))
			.map(([index, changed]) => ({
				...pattern,
				sizes: withEachSize(pattern.sizes, (size, other) => {
					if (other !== index) {
						return size;
					}
					// The change keeps each measurement a length.
					return {
						...size,
						measurements: changed(
							size.measurements,
						) as typeof size.measurements,
					};
				}),
			})),
	);
}

/** A pattern with one of its sizes not giving one of its measurements. */
const PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT: fc.Arbitrary<Pattern> =
	withSizeMeasurements(
		RESOLVING_PATTERNS.filter(({ measurements }) => measurements.length > 0),
		(pattern) =>
			fc.constantFrom(...pattern.measurements).map(
				({ slug }) =>
					(measurements) =>
						Object.fromEntries(
							Object.entries(measurements).filter(
								([measurement]) => measurement !== slug,
							),
						),
			),
	);

/**
 * A pattern with one of its sizes giving a measurement the pattern doesn't
 * define.
 */
const PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT: fc.Arbitrary<Pattern> =
	withSizeMeasurements(RESOLVING_PATTERNS, (pattern) =>
		fc.tuple(freeSlugsIn(pattern), LENGTHS).map(
			([slug, length]) =>
				(measurements) =>
					Object.fromEntries([...Object.entries(measurements), [slug, length]]),
		),
	);

export {
	PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK,
	PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE,
	PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT,
	PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT,
	RESOLVING_PATTERNS,
	withLoopOfFormulas,
	withUndefinedReference,
};
