import { fc } from "@fast-check/vitest";
import { type Label, labelled } from "./labels.ts";

// Labelled arbitraries of the lists, objects and union variants a pattern is
// made of, from the arbitraries of what is in them, for patterns.ts to build
// the format's parts with.

/**
 * The depth identifier every recursive value's `fc.oneof` and `fc.array`
 * share, so they count one depth between them and a pattern's nesting stays
 * shallow.
 */
const DEPTH_IDENTIFIER = "pattern";

/**
 * The constraints of `fc.oneof` for recursive values: the deeper a value is,
 * the more often it is the union's first variant, which doesn't recurse, and
 * from depth 4 always is, so generating a value always ends.
 */
const RECURSIVE_ONEOF_CONSTRAINTS = {
	depthIdentifier: DEPTH_IDENTIFIER,
	depthSize: "small",
	maxDepth: 4,
} as const satisfies fc.OneOfConstraints;

/**
 * The constraints of `fc.array` for a pattern's lists: short, so a pattern
 * stays small enough to read in a failure report, so none is as long as the
 * format allows.
 */
const ARRAY_CONSTRAINTS = {
	maxLength: 3,
} as const satisfies fc.ArrayConstraints;

/**
 * The constraints of `fc.array` for the lists inside recursive values, a
 * repeat's and a row's: short, and counting a depth with the recursive
 * values' `fc.oneof`. Only these count one: the lists a row is in count none,
 * or a row's operations would start at the depth where every `fc.oneof` gives
 * its first variant.
 */
const RECURSIVE_ARRAY_CONSTRAINTS = {
	...ARRAY_CONSTRAINTS,
	depthIdentifier: DEPTH_IDENTIFIER,
} as const satisfies fc.ArrayConstraints;

/** Any one of a vocabulary's values. */
function lChoiceOf<Value>(
	values: readonly Value[],
): fc.Arbitrary<Label<Value>> {
	return labelled(fc.constantFrom(...values), "choice");
}

/** A list of a pattern's parts, short (`ARRAY_CONSTRAINTS`). */
function lListOf<Value>(
	items: fc.Arbitrary<Value>,
): fc.Arbitrary<Label<Value[]>> {
	return labelled(fc.array(items, ARRAY_CONSTRAINTS), "list");
}

/** A list of instructions, short (`ARRAY_CONSTRAINTS`). */
function lInstructionListOf<Value>(
	items: fc.Arbitrary<Value>,
): fc.Arbitrary<Label<Value[]>> {
	return labelled(fc.array(items, ARRAY_CONSTRAINTS), "instruction-list");
}

/**
 * A list of instructions inside a recursive value, short
 * (`RECURSIVE_ARRAY_CONSTRAINTS`).
 */
function lRecursiveInstructionListOf<Value>(
	items: fc.Arbitrary<Value>,
): fc.Arbitrary<Label<Value[]>> {
	return labelled(
		fc.array(items, RECURSIVE_ARRAY_CONSTRAINTS),
		"instruction-list",
	);
}

/** An object outside a union, of the properties `model` makes. */
function lObjectOf<Properties>(
	model: {
		readonly [Key in keyof Properties]: fc.Arbitrary<Properties[Key]>;
	},
): fc.Arbitrary<Label<Properties>> {
	return labelled(fc.record(model), "object");
}

/** A tuple of two items. */
function lPairOf<Item>(
	items: fc.Arbitrary<Item>,
): fc.Arbitrary<Label<[Item, Item]>> {
	return labelled(fc.tuple(items, items), "pair");
}

/**
 * A variant of a union: an object of the tag `type`, labelled, and the
 * properties `model` makes after it.
 */
function lVariantOf<Type extends string, Properties>(
	type: Type,
	model: {
		readonly [Key in keyof Properties]: fc.Arbitrary<Properties[Key]>;
	},
): fc.Arbitrary<{ readonly type: Label<Type> } & Properties> {
	return fc
		.tuple(labelled(fc.constant(type), "tag"), fc.record(model))
		.map(([tag, properties]) => ({ type: tag, ...properties }));
}

export {
	lChoiceOf,
	lInstructionListOf,
	lListOf,
	lObjectOf,
	lPairOf,
	lRecursiveInstructionListOf,
	lVariantOf,
	RECURSIVE_ONEOF_CONSTRAINTS,
};
