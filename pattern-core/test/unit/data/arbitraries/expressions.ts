import { fc } from "@fast-check/vitest";
import type { Expression, Length, Pattern } from "../../../../src/index.ts";
import { LENGTH_UNITS } from "../../../../src/model/schema/common.ts";
import {
	hasNodes,
	type LabelledPattern,
	labelled,
	unwrapped,
} from "./labels.ts";
import {
	AMOUNTS,
	DIRECTIONS,
	GAUGES,
	LABELS,
	LENGTHS,
	lInstructionsWith,
	lPiecesOf,
	NUMBERS,
	PATTERNS,
	QUANTITIES,
	SLUGS,
	WHOLE_AMOUNTS,
	WHOLE_NUMBERS,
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

/** Numbers in an expression: whole ones, and any the format allows. */
const EXPRESSION_NUMBERS = fc.oneof(WHOLE_NUMBERS, NUMBERS);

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

/**
 * Any slug but those in `slugs`, often `constructor`: a slug every object
 * has as an inherited property, which a lookup by key can find by mistake.
 */
function slugsOutside(slugs: readonly string[]): fc.Arbitrary<string> {
	return fc
		.oneof(SLUGS, fc.constant("constructor"))
		.filter((slug) => !slugs.includes(slug));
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
				of: QUANTITIES,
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
				GAUGES.map((gauge) => ({ ...gauge, slug })),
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

/** Millimetres in each unit: 1 in is 25.4 mm by definition. */
const MILLIMETRES: Readonly<Record<Length["unit"], number>> = {
	mm: 1,
	cm: 10,
	in: 25.4,
};

/** A pattern in one of its sizes, and two references to the same length in it. */
interface LengthInTwoUnits {
	readonly given: SizedGiven;
	/** A reference to one of the lengths the pattern had. */
	readonly length: Expression;
	/** A reference to a measurement of the same length, in another unit. */
	readonly sameLength: Expression;
}

/** A length, as an expression that refers to it, and the length itself. */
interface LengthReference {
	readonly expression: Expression;
	readonly length: Length;
}

/** The lengths a pattern's expressions can refer to in one of its sizes. */
function lengthsIn({ pattern, size }: SizedGiven): LengthReference[] {
	const measured = pattern.sizes.find(
		({ slug }) => slug === size,
	)?.measurements;
	return [
		...Object.entries(measured ?? {}).map(([slug, length]) => ({
			expression: { measurement: slug },
			length,
		})),
		...pattern.gauges.flatMap((gauge) => [
			{
				expression: { gauge: gauge.slug, of: "width" as const },
				length: gauge.width,
			},
			{
				expression: { gauge: gauge.slug, of: "height" as const },
				length: gauge.height,
			},
		]),
	];
}

/** The same length, written in each of the other units. */
function inAnotherUnit({ value, unit }: Length): fc.Arbitrary<Length> {
	return fc
		.constantFrom(...LENGTH_UNITS.filter((other) => other !== unit))
		.map((other) => ({
			value: (value * MILLIMETRES[unit]) / MILLIMETRES[other],
			unit: other,
		}));
}

/**
 * A pattern with a measurement added: `inSize` in the given size, and
 * `elsewhere` in its other sizes.
 */
function withMeasurement(
	{ pattern, size }: SizedGiven,
	slug: string,
	inSize: Length,
	elsewhere: Length,
): Pattern {
	return {
		...pattern,
		sizes: pattern.sizes.map((entry) => {
			if (entry.slug === size) {
				return {
					...entry,
					measurements: { ...entry.measurements, [slug]: inSize },
				};
			}
			return {
				...entry,
				measurements: { ...entry.measurements, [slug]: elsewhere },
			};
		}),
		measurements: [...pattern.measurements, { slug, label: "" }],
	};
}

/**
 * A pattern in one of its sizes, one of the lengths it has, and a measurement
 * added to it that is the same length in another unit in that size, and any
 * length in its other sizes.
 */
const PATTERNS_WITH_A_LENGTH_IN_TWO_UNITS: fc.Arbitrary<LengthInTwoUnits> =
	PATTERNS_IN_A_SIZE.filter(
		(given) => given.size !== undefined && lengthsIn(given).length > 0,
	).chain((given) =>
		fc
			.record({
				reference: fc.constantFrom(...lengthsIn(given)),
				slug: slugsOutside(given.pattern.measurements.map(({ slug }) => slug)),
				otherSizes: LENGTHS,
			})
			.chain(({ reference, slug, otherSizes }) =>
				inAnotherUnit(reference.length).map((sameLength) => ({
					given: {
						...given,
						pattern: withMeasurement(given, slug, sameLength, otherSizes),
					},
					length: reference.expression,
					sameLength: { measurement: slug },
				})),
			),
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
	PATTERNS_WITH_A_LENGTH_IN_TWO_UNITS,
	PATTERNS_WITH_A_PER_SIZE,
	PATTERNS_WITH_AN_UNDEFINED_SLUG,
	PATTERNS_WITH_TWO_EXPRESSIONS,
};
