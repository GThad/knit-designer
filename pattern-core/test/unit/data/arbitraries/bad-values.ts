import { fc } from "@fast-check/vitest";
import { SEAM_METHODS, STITCHES } from "../../../../src/index.ts";
import {
	LENGTH_UNITS,
	SIDES,
	SLUG_REGEX,
} from "../../../../src/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	ROUNDING_DIRECTIONS,
} from "../../../../src/model/schema/expressions.ts";
import { EDGES } from "../../../../src/model/schema/finishing.ts";
import {
	METRIC_NEEDLE_SIZES,
	US_NEEDLE_SIZES,
} from "../../../../src/model/schema/pattern.ts";
import { SEGMENT_TYPES } from "../../../../src/model/schema/rows.ts";
import { isObject, JSON_VALUES, type JsonValue } from "./json.ts";
import { type Kind, type LabelledPattern, nodesOf } from "./labels.ts";
import {
	type Modified,
	modifiedAt,
	replacingBy,
	UNKNOWN_KEYS,
} from "./modifiers.ts";
import { NUMBERS } from "./patterns.ts";

// Modifiers of a pattern that break the format's schema, for property-based
// tests, as in `L_PATTERNS.chain(withBadValue("slug"))`: a value of a
// kind (labels.ts), wherever it is in the pattern, replaced by a value it
// can't be. What each kind can't be is in BAD_VALUES.

/** Text that isn't a slug. */
const NON_SLUGS = fc.oneof(
	fc.constantFrom("", "Slug", "two words", "-slug", "slug-", "a--b", "a_b"),
	fc.string({ unit: "binary" }).filter((string) => !SLUG_REGEX.test(string)),
);

/** Every value of every vocabulary, which a choice is one of. */
const CHOICES: ReadonlySet<JsonValue> = new Set([
	...STITCHES,
	...SEAM_METHODS,
	...SIDES,
	...LENGTH_UNITS,
	...EDGES,
	...SEGMENT_TYPES,
	...GAUGE_QUANTITIES,
	...ROUNDING_DIRECTIONS,
	...US_NEEDLE_SIZES,
	...METRIC_NEEDLE_SIZES,
]);

/** Numbers that aren't positive: 0 and below. */
const NON_POSITIVE_NUMBERS = fc.oneof(
	fc.constant(0),
	fc.double({ max: 0, noNaN: true, noDefaultInfinity: true }),
);

/** JSON values other than those `allowed` accepts. */
function otherThan(
	allowed: (value: JsonValue) => boolean,
): fc.Arbitrary<JsonValue> {
	return JSON_VALUES.filter((value) => !allowed(value));
}

/** Objects whose keys no object in the format has, `{}` included. */
const UNKNOWN_OBJECTS = fc
	.uniqueArray(fc.tuple(UNKNOWN_KEYS, JSON_VALUES), {
		maxLength: 2,
		selector: ([key]) => key,
	})
	// Object.fromEntries makes every key its own, even `__proto__`.
	.map((entries): JsonValue => Object.fromEntries(entries));

/** Values a union of object variants can't be: an object of no variant, or a value that isn't an object. */
const NON_OBJECT_UNION_VALUES = fc.oneof(
	UNKNOWN_OBJECTS,
	otherThan((value) => isObject(value)),
);

/** Values a union of numbers and object variants can't be. */
const NON_NUMBER_UNION_VALUES = fc.oneof(
	UNKNOWN_OBJECTS,
	otherThan((value) => isObject(value) || typeof value === "number"),
);

/** An array's items, or none for any other value. */
function itemsOf(value: JsonValue): readonly JsonValue[] {
	if (Array.isArray(value)) {
		return value;
	}
	return [];
}

/**
 * For each kind, the values a value of that kind can't be, given the value
 * it is. A value can be of several kinds, such as a number that is an
 * expression and the times a repeat runs; each kind's values are wrong for
 * all of them.
 */
const BAD_VALUES: {
	readonly [K in Kind]: (value: JsonValue) => fc.Arbitrary<JsonValue>;
} = {
	slug: () =>
		fc.oneof(
			NON_SLUGS,
			otherThan((value) => typeof value === "string"),
		),
	text: () => otherThan((value) => typeof value === "string"),
	flag: () => otherThan((value) => typeof value === "boolean"),
	"positive-number": () =>
		fc.oneof(
			NON_POSITIVE_NUMBERS,
			otherThan((value) => typeof value === "number"),
		),
	count: () =>
		fc.oneof(
			fc.integer({ max: 0 }),
			NUMBERS.filter((number) => !Number.isInteger(number)),
			otherThan((value) => typeof value === "number"),
		),
	choice: () => otherThan((value) => CHOICES.has(value)),
	constant: () => otherThan((value) => value === "flat"),
	// A stretch's end is a slug or null.
	"stretch-end": () =>
		fc.oneof(
			NON_SLUGS,
			otherThan((value) => typeof value === "string" || value === null),
		),
	needle: () => NON_OBJECT_UNION_VALUES,
	expression: () => NON_NUMBER_UNION_VALUES,
	times: () => NON_NUMBER_UNION_VALUES,
	operation: () =>
		fc.oneof(
			NON_OBJECT_UNION_VALUES,
			// Both hold and pickUp have stitches, so it is of neither.
			JSON_VALUES.map((stitches): JsonValue => ({ stitches })),
		),
	"row-entry": () => NON_OBJECT_UNION_VALUES,
	pair: (value) => {
		const items = itemsOf(value);
		return fc.oneof(
			fc.subarray([...items], { maxLength: items.length - 1 }),
			fc
				.array(JSON_VALUES, { minLength: 1, maxLength: 3 })
				.map((extra) => [...items, ...extra]),
		);
	},
	list: () => otherThan((value) => Array.isArray(value)),
	record: () => otherThan((value) => isObject(value)),
	object: () => otherThan((value) => isObject(value)),
};

/**
 * The pattern with one of its values of a kind, at any depth, replaced by a
 * value that kind can't be. The pattern must have one
 * (`hasNodes(kind)`).
 *
 * @param kind - The kind of value to replace.
 */
function withBadValue(kind: Kind) {
	return (labelledPattern: LabelledPattern): fc.Arbitrary<Modified> =>
		modifiedAt(
			labelledPattern.pattern,
			nodesOf(kind, labelledPattern),
			({ value }) => BAD_VALUES[kind](value).map(replacingBy),
		);
}

export { withBadValue };
