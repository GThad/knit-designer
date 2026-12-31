import { fc } from "@fast-check/vitest";
import {
	LENGTH_UNITS,
	MAX_AMOUNT,
	MAX_INSTRUCTION_LIST_LENGTH,
	MAX_LABEL_LENGTH,
	MAX_LIST_LENGTH,
	MAX_SLUG_LENGTH,
	MIN_AMOUNT,
	SIDES,
	SLUG_REGEX,
} from "../../../../src/file/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	MAX_EXPRESSION_NUMBER,
	ROUNDING_DIRECTIONS,
} from "../../../../src/file/model/schema/expressions.ts";
import {
	EDGES,
	MAX_SEAM_INSET,
} from "../../../../src/file/model/schema/finishing.ts";
import {
	MAX_DESCRIPTION_LENGTH,
	METRIC_NEEDLE_SIZES,
	PATTERN_SCHEMA,
	US_NEEDLE_SIZES,
} from "../../../../src/file/model/schema/pattern.ts";
import { SEGMENT_TYPES } from "../../../../src/file/model/schema/rows.ts";
import { isObject as isSchemaObject } from "../../../../src/file/utils.ts";
import { SEAM_METHODS, STITCHES } from "../../../../src/index.ts";
import { isObject, JSON_VALUES, type JsonValue } from "./json.ts";
import { type Kind, type LabelledPattern, nodesOf } from "./labels.ts";
import {
	type Modified,
	modifiedAt,
	replacingBy,
	UNKNOWN_KEYS,
} from "./modifiers.ts";
import { stringsOfLength } from "./strings.ts";

// Modifiers of a pattern that break the format's schema, for property-based
// tests, as in `L_PATTERNS.chain(withBadValue("slug"))`: a value of a
// kind (labels.ts), wherever it is in the pattern, replaced by a value it
// can't be. What each kind can't be is in BAD_VALUES.

/** Text that isn't a slug, such as one a character too long. */
const NON_SLUGS = fc.oneof(
	fc.constantFrom(
		"",
		"Slug",
		"two words",
		"-slug",
		"slug-",
		"a--b",
		"a_b",
		"a".repeat(MAX_SLUG_LENGTH + 1),
	),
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

/**
 * The tags in a schema: the `type` each variant of a union has, which only
 * that variant's objects can have.
 */
function tagsIn(schema: unknown): unknown[] {
	if (Array.isArray(schema)) {
		return schema.flatMap(tagsIn);
	}
	if (!isSchemaObject(schema)) {
		return [];
	}
	const tags = Object.values(schema).flatMap(tagsIn);
	const { properties } = schema;
	if (!isSchemaObject(properties)) {
		return tags;
	}
	const { type } = properties;
	if (isSchemaObject(type) && Object.hasOwn(type, "const")) {
		const { const: tag } = type;
		tags.push(tag);
	}
	return tags;
}

/** Every tag of every variant of the format's unions. */
const TAGS: ReadonlySet<unknown> = new Set(tagsIn(PATTERN_SCHEMA));

/**
 * Finite numbers below `min` and above `max`, such as the 1e-300 and 1e300
 * a corrupt file can hold.
 */
function numbersOutside(min: number, max: number): fc.Arbitrary<number> {
	return fc.oneof(
		fc.double({
			max: min,
			maxExcluded: true,
			noNaN: true,
			noDefaultInfinity: true,
		}),
		fc.double({
			min: max,
			minExcluded: true,
			noNaN: true,
			noDefaultInfinity: true,
		}),
	);
}

/**
 * Numbers that aren't whole numbers from `min` to `max`: those outside
 * them, and fractions between them. A -0 is the whole number 0, so is never
 * one of them.
 */
function numbersNotWholeFrom(min: number, max: number): fc.Arbitrary<number> {
	return fc
		.oneof(numbersOutside(min, max), fc.double({ min, max, noNaN: true }))
		.filter(
			(number) => !(Number.isInteger(number) && number >= min && number <= max),
		);
}

/** Numbers outside an expression's bounds. */
const OUT_OF_RANGE_EXPRESSION_NUMBERS = numbersOutside(
	-MAX_EXPRESSION_NUMBER,
	MAX_EXPRESSION_NUMBER,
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

/** Values a union of expression numbers and object variants can't be. */
const NON_NUMBER_UNION_VALUES = fc.oneof(
	UNKNOWN_OBJECTS,
	OUT_OF_RANGE_EXPRESSION_NUMBERS,
	otherThan((value) => isObject(value) || typeof value === "number"),
);

/**
 * Expressions that can evaluate to a fraction, so are counts only inside a
 * `round`: references, a division, and a perSize of any expression. Each is
 * otherwise valid, so only its place is wrong.
 */
const NON_COUNT_EXPRESSIONS: fc.Arbitrary<JsonValue> = fc.constantFrom(
	{ type: "formula", slug: "a" },
	{ type: "measurement", slug: "a" },
	...GAUGE_QUANTITIES.map((of) => ({ type: "gauge", slug: "a", of })),
	{ type: "divide", terms: [4, 2] },
	{ type: "perSize", values: { a: { type: "formula", slug: "a" } } },
);

/**
 * Values a count, of at least `min`, can't be: a number that isn't a whole
 * number from `min`, an expression that isn't a count, an object of no
 * expression, or a value that is neither.
 */
function nonCountsFrom(min: number): fc.Arbitrary<JsonValue> {
	return fc.oneof(
		NON_COUNT_EXPRESSIONS,
		UNKNOWN_OBJECTS,
		numbersNotWholeFrom(min, MAX_EXPRESSION_NUMBER),
		otherThan((value) => isObject(value) || typeof value === "number"),
	);
}

/** An array's items, or none for any other value. */
function itemsOf(value: JsonValue): readonly JsonValue[] {
	if (Array.isArray(value)) {
		return value;
	}
	return [];
}

/** Text a character longer than `maxLength`, or values that aren't text. */
function nonTextUpTo(maxLength: number): fc.Arbitrary<JsonValue> {
	return fc.oneof(
		stringsOfLength(maxLength + 1),
		otherThan((value) => typeof value === "string"),
	);
}

/**
 * Values a list of at most `maxLength` items can't be: values that aren't
 * lists, and, for a list with items, the list with them repeated past
 * `maxLength`, so only its length is wrong.
 */
function nonListsUpTo(
	value: JsonValue,
	maxLength: number,
): fc.Arbitrary<JsonValue> {
	const items = itemsOf(value);
	const nonLists = otherThan((other) => Array.isArray(other));
	if (items.length === 0) {
		return nonLists;
	}
	const copies = Math.ceil((maxLength + 1) / items.length);
	return fc.oneof(
		nonLists,
		fc.constant(Array.from({ length: copies }, () => items).flat()),
	);
}

/**
 * Values a record can't be: values that aren't objects, and, for a record
 * with entries, the record with its first entry's value under more new
 * keys than a record can have, so only its size is wrong.
 */
function nonRecords(value: JsonValue): fc.Arbitrary<JsonValue> {
	const nonObjects = otherThan((other) => isObject(other));
	if (!isObject(value)) {
		return nonObjects;
	}
	const [entry] = Object.values(value);
	if (entry === undefined) {
		return nonObjects;
	}
	const extra = Array.from({ length: MAX_LIST_LENGTH + 1 }, (_, index) => [
		`extra-${index}`,
		entry,
	]);
	return fc.oneof(
		nonObjects,
		// Object.fromEntries makes every key its own, even `__proto__`.
		fc.constant(Object.fromEntries([...Object.entries(value), ...extra])),
	);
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
	label: () => nonTextUpTo(MAX_LABEL_LENGTH),
	description: () => nonTextUpTo(MAX_DESCRIPTION_LENGTH),
	flag: () => otherThan((value) => typeof value === "boolean"),
	amount: () =>
		fc.oneof(
			numbersOutside(MIN_AMOUNT, MAX_AMOUNT),
			otherThan((value) => typeof value === "number"),
		),
	"gauge-count": () =>
		fc.oneof(
			numbersOutside(1, MAX_AMOUNT),
			otherThan((value) => typeof value === "number"),
		),
	multiple: () =>
		fc.oneof(
			numbersNotWholeFrom(1, MAX_AMOUNT),
			otherThan((value) => typeof value === "number"),
		),
	inset: () =>
		fc.oneof(
			numbersNotWholeFrom(1, MAX_SEAM_INSET),
			otherThan((value) => typeof value === "number"),
		),
	choice: () => otherThan((value) => CHOICES.has(value)),
	constant: () => otherThan((value) => value === "flat"),
	// Any other tag can be another variant's of the same union, with the same
	// properties, as `sm` and `rm` are.
	tag: () => otherThan((value) => TAGS.has(value)),
	// A stretch's end is a slug or null.
	"stretch-end": () =>
		fc.oneof(
			NON_SLUGS,
			otherThan((value) => typeof value === "string" || value === null),
		),
	needle: () => NON_OBJECT_UNION_VALUES,
	expression: () => NON_NUMBER_UNION_VALUES,
	count: () => nonCountsFrom(0),
	"positive-count": () => nonCountsFrom(1),
	times: () => NON_NUMBER_UNION_VALUES,
	operation: () =>
		fc.oneof(
			NON_OBJECT_UNION_VALUES,
			// An operation's properties without its tag, so it is of no variant.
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
	list: (value) => nonListsUpTo(value, MAX_LIST_LENGTH),
	"instruction-list": (value) =>
		nonListsUpTo(value, MAX_INSTRUCTION_LIST_LENGTH),
	record: nonRecords,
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
