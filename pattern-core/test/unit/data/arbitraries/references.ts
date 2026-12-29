import { fc } from "@fast-check/vitest";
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
} from "./expressions.ts";
import type { JsonValue } from "./json.ts";
import { modified, type Path, replacingBy } from "./modifiers.ts";
import { DIRECTIONS, MULTIPLES, wholeNumbersFrom } from "./patterns.ts";

// Patterns whose references all lead somewhere, which check passes, with
// references in their pieces' counts as well as their formulas, and the
// same patterns with one reference changed so that it leads nowhere.

/** The kinds of definition an expression refers to by slug. */
const REFERRED_KINDS = ["formula", "measurement", "gauge"] as const;

/** One of the {@link REFERRED_KINDS}. */
type ReferredKind = (typeof REFERRED_KINDS)[number];

/** A pattern with something put in one place, and where it is. */
interface Placed {
	readonly pattern: Pattern;
	readonly path: Path;
}

/** A pattern with one of its sizes changed, and the measurement it's about. */
interface SizeChanged {
	readonly pattern: Pattern;
	/** The size's index in the pattern's sizes. */
	readonly index: number;
	/** The measurement's slug. */
	readonly slug: string;
}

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
				fc.record({ add: pairs }),
				fc.record({ subtract: pairs }),
				fc.record({ multiply: pairs }),
				fc.record({
					round: expressionsOver(references),
					to: MULTIPLES,
					direction: DIRECTIONS,
				}),
			];
			/** perSizes with an entry for each size from `entries`, if there are sizes. */
			function perSizesOf(entries: fc.Arbitrary<Count>): fc.Arbitrary<Count>[] {
				if (references.sizes.length === 0) {
					return [];
				}
				return [
					fc.record({
						perSize: fc.record(
							Object.fromEntries(
								references.sizes.map((size) => [size, entries]),
							),
						),
					}),
				];
			}
			return {
				count: fc.oneof(
					COUNT_ONEOF_CONSTRAINTS,
					wholeNumbersFrom(0),
					...perSizesOf(tie("count")),
					...branches,
				),
				least: fc.oneof(
					COUNT_ONEOF_CONSTRAINTS,
					wholeNumbersFrom(least),
					...perSizesOf(tie("least")),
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
 * expression, or inside a round in place of a count of its pieces. The path
 * is the expression's.
 */
function withExpression(
	given: SizedGiven,
	expression: Expression,
): fc.Arbitrary<Placed> {
	const places = [
		...given.pattern.formulas.map((_, index) => ({
			path: ["formulas", index, "expression"],
			replacement: expression,
			at: ["formulas", index, "expression"],
		})),
		...countsOf(given).map(({ path }) => ({
			path,
			replacement: { round: expression, to: 1, direction: "nearest" },
			at: [...path, "round"],
		})),
	];
	return fc.constantFrom(...places).map(({ path, replacement, at }) => ({
		// Putting an expression in an expression's place leaves a pattern.
		pattern: modified(
			given.pattern,
			path,
			replacingBy(replacement as JsonValue),
		) as Pattern,
		path: at,
	}));
}

/**
 * A pattern with a reference to a `kind` of definition it doesn't define put
 * in one place ({@link withExpression}), and the slug referred to. A
 * gauge's reference is to its stitches.
 */
function withUndefinedReference(
	kind: ReferredKind,
): fc.Arbitrary<Placed & { readonly slug: string }> {
	return L_RESOLVING_PATTERNS.chain((given) =>
		freeSlugsIn(given.pattern).chain((slug) => {
			let reference: Expression = { formula: slug };
			if (kind === "measurement") {
				reference = { measurement: slug };
			} else if (kind === "gauge") {
				reference = { gauge: slug, of: "stitches" };
			}
			return withExpression(given, reference).map((placed) => ({
				...placed,
				slug,
			}));
		}),
	);
}

/**
 * A pattern with `length` formulas added after its own, each referring to
 * the next and the last to the first, so that they loop: one that refers to
 * itself, or two that refer to each other. Nothing else refers to them.
 */
function withLoopOfFormulas(length: number): fc.Arbitrary<{
	readonly pattern: Pattern;
	/** The added formulas' slugs, in order. */
	readonly slugs: readonly string[];
}> {
	return RESOLVING_PATTERNS.chain((pattern) =>
		fc
			.uniqueArray(freeSlugsIn(pattern), {
				minLength: length,
				maxLength: length,
			})
			.map((slugs) => ({
				pattern: {
					...pattern,
					formulas: [
						...pattern.formulas,
						...slugs.map((slug, index) => ({
							slug,
							label: "",
							expression: { formula: slugs[(index + 1) % length] ?? slug },
						})),
					],
				},
				slugs,
			})),
	);
}

/** Patterns whose references all lead somewhere, with at least one size. */
const L_RESOLVING_PATTERNS_WITH_SIZES = L_RESOLVING_PATTERNS.filter(
	({ pattern }) => pattern.sizes.length > 0,
);

/**
 * A pattern with a perSize put in one place ({@link withExpression}) that
 * has an entry for each of its sizes but one, and that size.
 */
const PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE: fc.Arbitrary<
	Placed & { readonly size: string }
> = L_RESOLVING_PATTERNS_WITH_SIZES.chain((given) =>
	fc.constantFrom(...given.pattern.sizes).chain(({ slug: size }) =>
		withExpression(given, {
			perSize: Object.fromEntries(
				given.pattern.sizes
					.filter(({ slug }) => slug !== size)
					.map(({ slug }) => [slug, 1]),
			),
		}).map((placed) => ({ ...placed, size })),
	),
);

/**
 * A pattern with a perSize put in one place ({@link withExpression}) that
 * has an entry for each of its sizes and, after them, one for a size it
 * doesn't have, and that size.
 */
const PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK: fc.Arbitrary<
	Placed & { readonly size: string }
> = L_RESOLVING_PATTERNS.chain((given) =>
	freeSlugsIn(given.pattern).chain((size) =>
		withExpression(given, {
			perSize: Object.fromEntries([
				...given.pattern.sizes.map(({ slug }) => [slug, 1]),
				[size, 1],
			]),
		}).map((placed) => ({ ...placed, size })),
	),
);

/**
 * A pattern with one of its sizes not giving one of its measurements, the
 * size's index, and the measurement.
 */
const PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT: fc.Arbitrary<SizeChanged> =
	RESOLVING_PATTERNS.filter(
		({ sizes, measurements }) => sizes.length > 0 && measurements.length > 0,
	).chain((pattern) =>
		fc
			.tuple(
				fc.nat({ max: pattern.sizes.length - 1 }),
				fc.constantFrom(...pattern.measurements),
			)
			.map(([index, { slug }]) => ({
				pattern: {
					...pattern,
					sizes: pattern.sizes.map((size, other) => {
						if (other !== index) {
							return size;
						}
						return {
							...size,
							measurements: Object.fromEntries(
								Object.entries(size.measurements).filter(
									([measurement]) => measurement !== slug,
								),
							),
						};
					}),
				},
				index,
				slug,
			})),
	);

/**
 * A pattern with one of its sizes giving, after its own measurements, one
 * the pattern doesn't define, the size's index, and the measurement.
 */
const PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT: fc.Arbitrary<SizeChanged> =
	RESOLVING_PATTERNS.filter(({ sizes }) => sizes.length > 0).chain((pattern) =>
		fc
			.tuple(
				fc.nat({ max: pattern.sizes.length - 1 }),
				freeSlugsIn(pattern),
				LENGTHS,
			)
			.map(([index, slug, length]) => ({
				pattern: {
					...pattern,
					sizes: pattern.sizes.map((size, other) => {
						if (other !== index) {
							return size;
						}
						return {
							...size,
							measurements: Object.fromEntries([
								...Object.entries(size.measurements),
								[slug, length],
							]),
						};
					}),
				},
				index,
				slug,
			})),
	);

export {
	PATTERNS_WITH_A_PER_SIZE_FOR_A_SIZE_THEY_LACK,
	PATTERNS_WITH_A_PER_SIZE_WITHOUT_A_SIZE,
	PATTERNS_WITH_A_SIZE_GIVING_AN_UNDEFINED_MEASUREMENT,
	PATTERNS_WITH_A_SIZE_WITHOUT_A_MEASUREMENT,
	REFERRED_KINDS,
	RESOLVING_PATTERNS,
	withLoopOfFormulas,
	withUndefinedReference,
};
