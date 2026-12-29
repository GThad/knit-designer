import { fc } from "@fast-check/vitest";
import type { Expression, Pattern } from "../../../../src/index.ts";
import {
	LENGTH_UNITS,
	MAX_AMOUNT,
} from "../../../../src/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	MAX_EXPRESSION_NUMBER,
	ROUNDING_DIRECTIONS,
} from "../../../../src/model/schema/expressions.ts";
import {
	METRIC_NEEDLE_SIZES,
	US_NEEDLE_SIZES,
} from "../../../../src/model/schema/pattern.ts";
import {
	hasNodes,
	type LabelledPattern,
	labelled,
	unwrapped,
} from "./labels.ts";
import {
	AMOUNTS,
	LABELS,
	lInstructionsWith,
	lPiecesOf,
	NUMBERS,
	PATTERNS,
	SLUGS,
} from "./patterns.ts";

// Arbitraries for evaluating: patterns whose expressions can be evaluated, in
// one of their sizes. Every reference in them resolves: to one of the
// pattern's sizes, measurements, gauges or formulas, and a formula refers only
// to formulas before it, so none refers to itself. They aren't realistic:
// counts and lengths mix freely, and numbers are anything the format allows,
// so they reach every kind of expression evaluating has, at any depth.

/** The slugs a pattern's expressions can refer to. */
interface References {
	readonly sizes: readonly string[];
	/** The measurements every size defines. */
	readonly measurements: readonly string[];
	readonly gauges: readonly string[];
	readonly formulas: readonly string[];
}

/** A pattern, with its counts labelled, and one of its sizes. */
interface SizedGiven extends LabelledPattern {
	/** One of the pattern's size slugs, or `undefined` if it has none. */
	readonly size: string | undefined;
}

/**
 * The constraints of `fc.oneof` for an expression: the deeper it is, the more
 * often it is a number or a reference, and from depth 4 always is.
 */
const EXPRESSION_ONEOF_CONSTRAINTS = {
	depthIdentifier: "expression",
	depthSize: "small",
	maxDepth: 4,
} as const satisfies fc.OneOfConstraints;

/** Whole numbers an expression can be. */
const WHOLE_NUMBERS = fc.integer({
	min: -MAX_EXPRESSION_NUMBER,
	max: MAX_EXPRESSION_NUMBER,
});

/** Whole numbers `round` can round to a multiple of. */
const WHOLE_AMOUNTS = fc.integer({ min: 1, max: MAX_AMOUNT });

/** The directions `round` rounds in. */
const DIRECTIONS = fc.constantFrom(...ROUNDING_DIRECTIONS);

/** Numbers in an expression: whole ones, and any the format allows. */
const EXPRESSION_NUMBERS = fc.oneof(WHOLE_NUMBERS, NUMBERS);

const LENGTHS = fc.record({
	value: AMOUNTS,
	unit: fc.constantFrom(...LENGTH_UNITS),
});

const NEEDLES = fc.oneof(
	fc.record({ us: fc.constantFrom(...US_NEEDLE_SIZES) }),
	fc.record({ metric: fc.constantFrom(...METRIC_NEEDLE_SIZES) }),
);

/**
 * Slugs for a pattern's expressions to refer to. A pattern without sizes has
 * no measurements, since only a size defines them.
 */
const REFERENCES: fc.Arbitrary<References> = fc
	.record({
		sizes: fc.uniqueArray(SLUGS, { maxLength: 3 }),
		measurements: fc.uniqueArray(SLUGS, { maxLength: 3 }),
		gauges: fc.uniqueArray(SLUGS, { maxLength: 2 }),
		formulas: fc.uniqueArray(SLUGS, { maxLength: 3 }),
	})
	.map((references) => {
		if (references.sizes.length === 0) {
			return { ...references, measurements: [] };
		}
		return references;
	});

/** Any slug but those in `slugs`. */
function slugsOutside(slugs: readonly string[]): fc.Arbitrary<string> {
	return SLUGS.filter((slug) => !slugs.includes(slug));
}

/** Expressions that refer only to `references`, of every kind there is. */
function expressionsOver({
	sizes,
	measurements,
	gauges,
	formulas,
}: References): fc.Arbitrary<Expression> {
	const leaves: fc.Arbitrary<Expression>[] = [EXPRESSION_NUMBERS];
	if (formulas.length > 0) {
		leaves.push(fc.record({ formula: fc.constantFrom(...formulas) }));
	}
	if (measurements.length > 0) {
		leaves.push(fc.record({ measurement: fc.constantFrom(...measurements) }));
	}
	if (gauges.length > 0) {
		leaves.push(
			fc.record({
				gauge: fc.constantFrom(...gauges),
				of: fc.constantFrom(...GAUGE_QUANTITIES),
			}),
		);
	}
	// letrec types its arbitraries only for a type with an index signature.
	return fc.letrec<{ expression: Expression } & Record<string, unknown>>(
		(tie) => {
			const pairs = fc.tuple(tie("expression"), tie("expression"));
			const branches: fc.Arbitrary<Expression>[] = [];
			if (sizes.length > 0) {
				const perSize = fc.record(
					Object.fromEntries(sizes.map((size) => [size, tie("expression")])),
				);
				branches.push(fc.record({ perSize }));
			}
			return {
				expression: fc.oneof(
					EXPRESSION_ONEOF_CONSTRAINTS,
					fc.oneof(...leaves),
					...branches,
					fc.record({ add: pairs }),
					fc.record({ subtract: pairs }),
					fc.record({ multiply: pairs }),
					fc.record({ divide: pairs }),
					fc.record({
						round: tie("expression"),
						to: AMOUNTS,
						direction: DIRECTIONS,
					}),
				),
			};
		},
	).expression;
}

/**
 * The parts of a pattern that `references` names: its sizes, each defining
 * every measurement, its gauges, its measurements and its formulas.
 */
function definitionsOf(references: References) {
	return fc.record({
		sizes: fc.tuple(
			...references.sizes.map((slug) =>
				fc.record({
					slug: fc.constant(slug),
					label: LABELS,
					measurements: fc.record(
						Object.fromEntries(
							references.measurements.map((measurement) => [
								measurement,
								LENGTHS,
							]),
						),
					),
				}),
			),
		),
		gauges: fc.tuple(
			...references.gauges.map((slug) =>
				fc.record({
					slug: fc.constant(slug),
					label: LABELS,
					needle: NEEDLES,
					stitches: AMOUNTS,
					width: LENGTHS,
					rows: AMOUNTS,
					height: LENGTHS,
				}),
			),
		),
		measurements: fc.tuple(
			...references.measurements.map((slug) =>
				fc.record({ slug: fc.constant(slug), label: LABELS }),
			),
		),
		formulas: fc.tuple(
			...references.formulas.map((slug, index) =>
				fc.record({
					slug: fc.constant(slug),
					label: LABELS,
					expression: expressionsOver({
						...references,
						formulas: references.formulas.slice(0, index),
					}),
				}),
			),
		),
	});
}

/**
 * Expressions a pattern's references all resolve in, of every kind there is.
 *
 * @param pattern - A pattern from {@link PATTERNS_IN_A_SIZE}.
 * @returns The expressions.
 */
function expressionsIn(pattern: Pattern): fc.Arbitrary<Expression> {
	return expressionsOver({
		sizes: pattern.sizes.map(({ slug }) => slug),
		measurements: pattern.measurements.map(({ slug }) => slug),
		gauges: pattern.gauges.map(({ slug }) => slug),
		formulas: pattern.formulas.map(({ slug }) => slug),
	});
}

/** One of the sizes, or `undefined` if there are none. */
function sizeOf({ sizes }: References): fc.Arbitrary<string | undefined> {
	if (sizes.length === 0) {
		return fc.constant(undefined);
	}
	return fc.constantFrom(...sizes);
}

/**
 * `perSize` expressions with an entry for each of a pattern's sizes, each an
 * expression its references resolve in.
 *
 * @param pattern - A pattern from {@link PATTERNS_IN_A_SIZE}.
 * @returns The expressions.
 */
function perSizesIn(pattern: Pattern) {
	return fc.record({
		perSize: fc.record(
			Object.fromEntries(
				pattern.sizes.map(({ slug }) => [slug, expressionsIn(pattern)]),
			),
		),
	});
}

/**
 * Patterns whose expressions all resolve, in one of their sizes, with at
 * least one count. Each count in their pieces is an expression labelled
 * `expression`; nothing else is labelled. The parts expressions don't refer
 * to come from {@link PATTERNS}.
 */
const PATTERNS_IN_A_SIZE: fc.Arbitrary<SizedGiven> = fc
	.tuple(PATTERNS, REFERENCES)
	.chain(([base, references]) =>
		fc
			.record({
				definitions: definitionsOf(references),
				size: sizeOf(references),
				pieces: lPiecesOf(
					lInstructionsWith(() =>
						labelled(expressionsOver(references), "expression"),
					).rowEntry,
				),
			})
			.map(({ definitions, size, pieces }) => ({
				...unwrapped({ ...base, ...definitions, pieces }),
				size,
			})),
	)
	.filter(hasNodes("expression"));

/** A pattern in one of its sizes, and two expressions its references resolve in. */
const PATTERNS_WITH_TWO_EXPRESSIONS = PATTERNS_IN_A_SIZE.chain((given) =>
	fc.record({
		given: fc.constant(given),
		first: expressionsIn(given.pattern),
		second: expressionsIn(given.pattern),
	}),
);

/** A pattern in one of its sizes, and a `perSize` with an entry for each size. */
const PATTERNS_WITH_A_PER_SIZE = PATTERNS_IN_A_SIZE.filter(
	({ size }) => size !== undefined,
).chain((given) =>
	fc.record({
		given: fc.constant(given),
		expression: perSizesIn(given.pattern),
	}),
);

/** A pattern in one of its sizes, and one of its formulas. */
const PATTERNS_WITH_A_FORMULA = PATTERNS_IN_A_SIZE.filter(
	({ pattern }) => pattern.formulas.length > 0,
).chain((given) =>
	fc.record({
		given: fc.constant(given),
		formula: fc.constantFrom(...given.pattern.formulas),
	}),
);

/** A pattern in one of its sizes, and one of the measurements its sizes define. */
const PATTERNS_WITH_A_MEASUREMENT = PATTERNS_IN_A_SIZE.filter(
	({ pattern }) => pattern.measurements.length > 0,
).chain((given) =>
	fc.record({
		given: fc.constant(given),
		measurement: fc.constantFrom(...given.pattern.measurements),
	}),
);

/** A pattern in one of its sizes, and one of its gauges. */
const PATTERNS_WITH_A_GAUGE = PATTERNS_IN_A_SIZE.filter(
	({ pattern }) => pattern.gauges.length > 0,
).chain((given) =>
	fc.record({
		given: fc.constant(given),
		gauge: fc.constantFrom(...given.pattern.gauges),
	}),
);

/**
 * A pattern in one of its sizes, and a slug that none of its formulas,
 * measurements or gauges has.
 */
const PATTERNS_WITH_AN_UNDEFINED_SLUG = PATTERNS_IN_A_SIZE.chain((given) =>
	fc.record({
		given: fc.constant(given),
		slug: slugsOutside([
			...given.pattern.formulas.map(({ slug }) => slug),
			...given.pattern.measurements.map(({ slug }) => slug),
			...given.pattern.gauges.map(({ slug }) => slug),
		]),
	}),
);

/**
 * A whole multiple of a whole `to`, and a factor to multiply it by and
 * divide it by again in floating point, in a rounding direction.
 */
const FLOATING_POINT_MULTIPLES = fc.record({
	multiples: WHOLE_NUMBERS,
	to: WHOLE_AMOUNTS,
	factor: AMOUNTS,
	direction: DIRECTIONS,
});

export {
	EXPRESSION_NUMBERS,
	FLOATING_POINT_MULTIPLES,
	PATTERNS_IN_A_SIZE,
	PATTERNS_WITH_A_FORMULA,
	PATTERNS_WITH_A_GAUGE,
	PATTERNS_WITH_A_MEASUREMENT,
	PATTERNS_WITH_A_PER_SIZE,
	PATTERNS_WITH_AN_UNDEFINED_SLUG,
	PATTERNS_WITH_TWO_EXPRESSIONS,
	WHOLE_AMOUNTS,
	WHOLE_NUMBERS,
};
