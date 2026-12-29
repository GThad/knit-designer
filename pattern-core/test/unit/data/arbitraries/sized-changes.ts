import { fc } from "@fast-check/vitest";
import type {
	CheckedPattern,
	Count,
	Expression,
	Pattern,
} from "../../../../src/index.ts";
import {
	checked,
	freeSlugsIn,
	L_PATTERNS_IN_A_SIZE,
	LENGTHS,
	type SizedGiven,
	slugsOutside,
} from "./expressions.ts";
import { isObject, type JsonValue } from "./json.ts";
import { type Kind, type Node, nodesOf } from "./labels.ts";
import { modifiedAt, replacingBy, valueAt } from "./modifiers.ts";

// Patterns in one of their sizes, from L_PATTERNS_IN_A_SIZE, changed in one
// place: most so that evaluating them fails, by a size they don't have or a
// count that can't be, and one so that it doesn't, by a formula nothing
// refers to. The rest have a reference that doesn't resolve or a loop of
// formulas, which check doesn't pass, for evaluating expressions on their
// own.

/** A pattern, which check need not pass, in one of its sizes. */
interface UncheckedGiven {
	readonly pattern: Pattern;
	/** One of the pattern's size slugs, or `undefined` if it has none. */
	readonly size: string | undefined;
}

/**
 * A pattern in one of its sizes with a measurement added that it defines
 * and none of its sizes gives, and the measurement's slug.
 */
const PATTERNS_WITH_A_MEASUREMENT_NO_SIZE_GIVES: fc.Arbitrary<{
	readonly given: UncheckedGiven;
	readonly slug: string;
}> = L_PATTERNS_IN_A_SIZE.chain((given) =>
	freeSlugsIn(given.pattern).map((slug) => ({
		given: {
			...given,
			pattern: {
				...given.pattern,
				measurements: [...given.pattern.measurements, { slug, label: "" }],
			},
		},
		slug,
	})),
);

/**
 * A pattern in one of its sizes with a measurement that each of its sizes
 * gives and it doesn't define, and the measurement's slug.
 */
const PATTERNS_WITH_A_MEASUREMENT_THEY_DONT_DEFINE: fc.Arbitrary<{
	readonly given: UncheckedGiven;
	readonly slug: string;
}> = L_PATTERNS_IN_A_SIZE.chain((given) =>
	fc.tuple(freeSlugsIn(given.pattern), LENGTHS).map(([slug, length]) => ({
		given: {
			...given,
			pattern: {
				...given.pattern,
				sizes: given.pattern.sizes.map((entry) => ({
					...entry,
					measurements: { ...entry.measurements, [slug]: length },
				})),
			},
		},
		slug,
	})),
);

/**
 * A pattern in one of its sizes with formulas added that refer to each other
 * round in a loop, and the slug of one of them: a formula that refers to
 * itself, or two that refer to each other.
 */
const PATTERNS_WITH_A_LOOP_OF_FORMULAS: fc.Arbitrary<{
	readonly given: UncheckedGiven;
	readonly slug: string;
}> = L_PATTERNS_IN_A_SIZE.chain((given) =>
	fc
		.uniqueArray(freeSlugsIn(given.pattern), { minLength: 1, maxLength: 2 })
		.map((slugs) => ({
			given: {
				...given,
				pattern: {
					...given.pattern,
					formulas: [
						...given.pattern.formulas,
						...slugs.map((slug, index) => ({
							slug,
							label: "",
							expression: {
								formula: slugs[(index + 1) % slugs.length] ?? slug,
							},
						})),
					],
				},
			},
			slug: slugs[0] ?? "",
		})),
);

/**
 * A pattern in one of its sizes from `given`, and the pattern with a formula
 * of `expression` added that nothing refers to.
 */
function withUnusedFormula(expression: Expression) {
	return (
		given: SizedGiven,
	): fc.Arbitrary<{
		readonly given: SizedGiven;
		readonly added: CheckedPattern;
	}> =>
		freeSlugsIn(given.pattern).map((slug) => ({
			given,
			added: checked({
				...given.pattern,
				formulas: [...given.pattern.formulas, { slug, label: "", expression }],
			}),
		}));
}

/**
 * A pattern and a size it doesn't have: a slug none of its sizes has, or,
 * for a pattern with sizes, `undefined`.
 */
const PATTERNS_AND_SIZES_THEY_LACK: fc.Arbitrary<{
	readonly pattern: CheckedPattern;
	readonly size: string | undefined;
}> = L_PATTERNS_IN_A_SIZE.chain((given) => {
	const others = slugsOutside(given.pattern.sizes.map(({ slug }) => slug));
	let sizes: fc.Arbitrary<string | undefined> = others;
	if (given.pattern.sizes.length > 0) {
		sizes = fc.option(others, { nil: undefined });
	}
	return fc.record({ pattern: fc.constant(given.pattern), size: sizes });
});

/**
 * The counts in a pattern's pieces labelled one of `kinds`, and, if `parent`
 * is given, in an object with that key: a `hold`'s or a `pickUp`'s stitches,
 * or an `untilStitches`.
 */
function countsAt(
	given: SizedGiven,
	kinds: readonly Kind[],
	parent?: string,
): Node[] {
	return kinds
		.flatMap((kind) => nodesOf(kind, given))
		.filter(({ path }) => {
			if (parent === undefined) {
				return true;
			}
			const object = valueAt(given.pattern, path.slice(0, -1));
			return isObject(object) && parent in object;
		});
}

/**
 * Patterns in one of their sizes from `given`, with one of their counts
 * {@link countsAt} finds replaced by `count`; they must have one.
 */
function withCount(count: Count, kinds: readonly Kind[], parent?: string) {
	return (given: SizedGiven): fc.Arbitrary<SizedGiven> =>
		modifiedAt(given.pattern, countsAt(given, kinds, parent), () =>
			fc.constant(replacingBy(count as JsonValue)),
		).map(({ document }) => ({
			...given,
			// Replacing a count by a count leaves a pattern.
			pattern: checked(document as Pattern),
		}));
}

export {
	countsAt,
	PATTERNS_AND_SIZES_THEY_LACK,
	PATTERNS_WITH_A_LOOP_OF_FORMULAS,
	PATTERNS_WITH_A_MEASUREMENT_NO_SIZE_GIVES,
	PATTERNS_WITH_A_MEASUREMENT_THEY_DONT_DEFINE,
	withCount,
	withUnusedFormula,
};
