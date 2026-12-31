import { fc } from "@fast-check/vitest";
import {
	type CheckedPattern,
	type Count,
	check,
	type Expression,
	type Gauge,
	type Length,
	type Pattern,
	type Size,
} from "../../../../src/index.ts";
import {
	type LabelledPattern,
	labelled,
	type Node,
	nodesOf,
	unwrapped,
	withoutLabels,
} from "./labels.ts";
import {
	AMOUNTS,
	DIRECTIONS,
	L_GAUGES,
	L_LENGTHS,
	LABELS,
	lInstructionsWith,
	lPiecesOf,
	MULTIPLES,
	NUMBERS,
	PATTERNS,
	QUANTITIES,
	SLUGS,
	WHOLE_NUMBERS,
	wholeNumbersFrom,
} from "./patterns.ts";
import { slugsIn, withUniqueSlugs } from "./slugs.ts";

// Arbitraries for evaluating: patterns check passes, in one of their sizes.
// Every reference in their expressions resolves: to one of the pattern's
// sizes, measurements, gauges or formulas, and each size gives every
// measurement. A formula refers only to formulas made before it, so none
// refers back to itself, though the pattern lists them in any order. Each
// has at least one size, as every pattern does. They aren't realistic:
// counts and lengths mix freely, and numbers are anything the format allows,
// so they reach every kind of expression evaluating has, at any depth, and
// an expression can come to a quantity no count can be. The counts in their
// pieces are ones evaluating works out: whole numbers it allows, and
// perSizes and rounds of them. The rest of the arbitraries here change one
// thing in such a pattern, to break it or to try a kind of expression.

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
	readonly pattern: CheckedPattern;
	/** One of the pattern's size slugs. */
	readonly size: string;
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

/**
 * The constraints of `fc.oneof` for a count, as for an expression but
 * counting its own depth, so the expressions in its rounds have theirs.
 */
const COUNT_ONEOF_CONSTRAINTS = {
	...EXPRESSION_ONEOF_CONSTRAINTS,
	depthIdentifier: "count",
} as const satisfies fc.OneOfConstraints;

/** Numbers in an expression: whole ones, and any the format allows. */
const EXPRESSION_NUMBERS = fc.oneof(WHOLE_NUMBERS, NUMBERS);

const LENGTHS = L_LENGTHS.map((length) => withoutLabels<Length>(length));

const GAUGES = L_GAUGES.map((gauge) => withoutLabels<Gauge>(gauge));

/**
 * Slugs for a pattern's expressions to refer to, none the same, as a
 * pattern's definitions' slugs can't be, with at least one size.
 */
const REFERENCES: fc.Arbitrary<References> = fc
	.uniqueArray(SLUGS, { minLength: 1, maxLength: 11 })
	.chain((slugs) =>
		fc
			.tuple(
				fc.integer({ min: 1, max: Math.min(3, slugs.length) }),
				fc.nat({ max: 3 }),
				fc.nat({ max: 2 }),
			)
			.map(([sizes, measurements, gauges]) => {
				const rest = slugs.slice(sizes);
				return {
					sizes: slugs.slice(0, sizes),
					measurements: rest.slice(0, measurements),
					gauges: rest.slice(measurements, measurements + gauges),
					formulas: rest.slice(
						measurements + gauges,
						measurements + gauges + 3,
					),
				};
			}),
	);

/**
 * The pattern, which must pass check, as the checked pattern check makes of
 * it: test data that check didn't pass is a mistake in the test data.
 */
function checked(pattern: Pattern): CheckedPattern {
	const result = check(pattern);
	if (!result.ok) {
		throw new Error(
			`Test data that check doesn't pass: ${result.issues[0]?.message}`,
		);
	}
	return result.pattern;
}

/**
 * A pattern's sizes, each changed by `change`, which is given its index too:
 * as many as before, so still at least one.
 */
function withEachSize(
	sizes: Pattern["sizes"],
	change: (size: Size, index: number) => Size,
): Pattern["sizes"] {
	const [first, ...rest] = sizes;
	return [
		change(first, 0),
		...rest.map((size, index) => change(size, index + 1)),
	];
}

/**
 * Any slug but those in `slugs`, often `constructor`: a slug every object
 * has as an inherited property, which a lookup by key can find by mistake.
 */
function slugsOutside(slugs: readonly string[]): fc.Arbitrary<string> {
	return fc
		.oneof(SLUGS, fc.constant("constructor"))
		.filter((slug) => !slugs.includes(slug));
}

/** A slug none of a pattern's definitions has, often `constructor`. */
function freeSlugsIn(pattern: Pattern): fc.Arbitrary<string> {
	return slugsOutside([...slugsIn(pattern)]);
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
		leaves.push(
			fc.record({
				type: fc.constant("formula"),
				slug: fc.constantFrom(...formulas),
			}),
		);
	}
	if (measurements.length > 0) {
		leaves.push(
			fc.record({
				type: fc.constant("measurement"),
				slug: fc.constantFrom(...measurements),
			}),
		);
	}
	if (gauges.length > 0) {
		leaves.push(
			fc.record({
				type: fc.constant("gauge"),
				slug: fc.constantFrom(...gauges),
				of: QUANTITIES,
			}),
		);
	}
	// letrec types its arbitraries only for a type with an index signature.
	return fc.letrec<{ expression: Expression } & Record<string, unknown>>(
		(tie) => {
			const pairs = fc.tuple(tie("expression"), tie("expression"));
			const perSize = fc.record(
				Object.fromEntries(sizes.map((size) => [size, tie("expression")])),
			);
			return {
				expression: fc.oneof(
					EXPRESSION_ONEOF_CONSTRAINTS,
					fc.oneof(...leaves),
					fc.record({ type: fc.constant("perSize"), values: perSize }),
					fc.record({ type: fc.constant("add"), terms: pairs }),
					fc.record({ type: fc.constant("subtract"), terms: pairs }),
					fc.record({ type: fc.constant("multiply"), terms: pairs }),
					fc.record({ type: fc.constant("divide"), terms: pairs }),
					fc.record({
						type: fc.constant("round"),
						expression: tie("expression"),
						to: MULTIPLES,
						direction: DIRECTIONS,
					}),
				),
			};
		},
	).expression;
}

/**
 * Counts that evaluating works out, of at least `least`: whole numbers no
 * more than the most a count can be, perSizes with an entry of them for each
 * of `references`' sizes, and rounds of them.
 */
function countsOver(
	references: References,
	least: number,
): fc.Arbitrary<Count> {
	// letrec types its arbitraries only for a type with an index signature.
	return fc.letrec<{ count: Count } & Record<string, unknown>>((tie) => {
		const perSize = fc.record(
			Object.fromEntries(references.sizes.map((size) => [size, tie("count")])),
		);
		return {
			count: fc.oneof(
				COUNT_ONEOF_CONSTRAINTS,
				wholeNumbersFrom(least),
				fc.record({
					type: fc.constant("round"),
					expression: tie("count"),
					to: fc.constant(1),
					direction: DIRECTIONS,
				}),
				fc.record({ type: fc.constant("perSize"), values: perSize }),
			),
		};
	}).count;
}

/**
 * The parts of a pattern that `references` names: its sizes, each giving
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
		// Each formula refers only to those before it in `references`, so
		// none refers back to itself, and the pattern lists them in any order.
		formulas: fc
			.tuple(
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
			)
			.chain((formulas) =>
				fc.shuffledSubarray(formulas, { minLength: formulas.length }),
			),
	});
}

/**
 * Expressions a pattern's references all resolve in, of every kind there is.
 *
 * @param pattern - A pattern from {@link L_PATTERNS_IN_A_SIZE}.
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

/**
 * `perSize` expressions with an entry for each of a pattern's sizes, each an
 * expression its references resolve in.
 *
 * @param pattern - A pattern from {@link L_PATTERNS_IN_A_SIZE}.
 * @returns The expressions.
 */
function perSizesIn(pattern: Pattern) {
	return fc.record({
		type: fc.constant("perSize"),
		values: fc.record(
			Object.fromEntries(
				pattern.sizes.map(({ slug }) => [slug, expressionsIn(pattern)]),
			),
		),
	});
}

/**
 * The counts in a pattern's pieces: the values labelled `count` or
 * `positive-count`.
 */
function countsOf(given: LabelledPattern): Node[] {
	return [...nodesOf("count", given), ...nodesOf("positive-count", given)];
}

/** Makes the counts of at least `least` a pattern's pieces have, from the slugs they can refer to. */
type CountsOver = (
	references: References,
	least: number,
) => fc.Arbitrary<Count>;

/**
 * Patterns whose expressions all resolve, in one of their sizes, with at
 * least one count, their formulas in any order. Each count in their pieces
 * is one `counts` makes, and is labelled `count` or `positive-count`
 * ({@link countsOf}); nothing else is labelled. The parts expressions don't
 * refer to come from {@link PATTERNS}.
 */
function lPatternsWithCounts(counts: CountsOver): fc.Arbitrary<SizedGiven> {
	return (
		fc
			.tuple(PATTERNS, REFERENCES)
			// The pattern's own slug is in the same scope as its definitions'.
			.filter(([base, references]) =>
				Object.values(references).every((slugs) => !slugs.includes(base.slug)),
			)
			.chain(([base, references]) =>
				fc
					.record({
						definitions: definitionsOf(references),
						size: fc.constantFrom(...references.sizes),
						pieces: lPiecesOf(
							lInstructionsWith({
								expression: () =>
									labelled(expressionsOver(references), "expression"),
								count: () => labelled(counts(references, 0), "count"),
								positiveCount: () =>
									labelled(counts(references, 1), "positive-count"),
							}).rowEntry,
						),
					})
					.map(({ definitions, size, pieces }) => {
						const { pattern, nodes } = unwrapped({
							...base,
							...definitions,
							pieces,
						});
						// Renaming the yarns', pieces', segments' and placements' slugs
						// leaves the references and the counts as they are.
						return { pattern: checked(withUniqueSlugs(pattern)), nodes, size };
					}),
			)
			.filter((given) => countsOf(given).length > 0)
	);
}

/**
 * Patterns whose expressions all resolve, in one of their sizes, with at
 * least one count, as {@link lPatternsWithCounts} makes them. The counts
 * in their pieces are ones evaluating works out ({@link countsOver}).
 */
const L_PATTERNS_IN_A_SIZE: fc.Arbitrary<SizedGiven> =
	lPatternsWithCounts(countsOver);

/** A pattern in one of its sizes, and two expressions its references resolve in. */
const PATTERNS_WITH_TWO_EXPRESSIONS = L_PATTERNS_IN_A_SIZE.chain((given) =>
	fc.record({
		given: fc.constant(given),
		first: expressionsIn(given.pattern),
		second: expressionsIn(given.pattern),
	}),
);

/** A pattern in one of its sizes, and a `perSize` with an entry for each size. */
const PATTERNS_WITH_A_PER_SIZE = L_PATTERNS_IN_A_SIZE.chain((given) =>
	fc.record({
		given: fc.constant(given),
		expression: perSizesIn(given.pattern),
	}),
);

/** A pattern in one of its sizes, and one of its formulas. */
const PATTERNS_WITH_A_FORMULA = L_PATTERNS_IN_A_SIZE.filter(
	({ pattern }) => pattern.formulas.length > 0,
).chain((given) =>
	fc.record({
		given: fc.constant(given),
		formula: fc.constantFrom(...given.pattern.formulas),
	}),
);

/** A pattern in one of its sizes, and one of its gauges. */
const PATTERNS_WITH_A_GAUGE = L_PATTERNS_IN_A_SIZE.filter(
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
const PATTERNS_WITH_AN_UNDEFINED_SLUG = L_PATTERNS_IN_A_SIZE.chain((given) =>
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
	to: MULTIPLES,
	factor: AMOUNTS,
	direction: DIRECTIONS,
});

export type { References, SizedGiven };
export {
	COUNT_ONEOF_CONSTRAINTS,
	checked,
	countsOf,
	EXPRESSION_NUMBERS,
	expressionsOver,
	FLOATING_POINT_MULTIPLES,
	freeSlugsIn,
	L_PATTERNS_IN_A_SIZE,
	LENGTHS,
	lPatternsWithCounts,
	PATTERNS_WITH_A_FORMULA,
	PATTERNS_WITH_A_GAUGE,
	PATTERNS_WITH_A_PER_SIZE,
	PATTERNS_WITH_AN_UNDEFINED_SLUG,
	PATTERNS_WITH_TWO_EXPRESSIONS,
	slugsOutside,
	withEachSize,
};
