import { fc } from "@fast-check/vitest";
import { SEAM_METHODS, STITCHES } from "../../../src/index.ts";
import {
	LENGTH_UNITS,
	SIDES,
	SLUG_REGEX,
} from "../../../src/model/schema/common.ts";
import {
	GAUGE_QUANTITIES,
	ROUNDING_DIRECTIONS,
} from "../../../src/model/schema/expressions.ts";
import { EDGES } from "../../../src/model/schema/finishing.ts";
import {
	METRIC_NEEDLE_SIZES,
	US_NEEDLE_SIZES,
} from "../../../src/model/schema/pattern.ts";
import { SEGMENT_TYPES } from "../../../src/model/schema/rows.ts";
import {
	changed,
	JSON_VALUES,
	type Json,
	UNKNOWN_KEYS,
} from "./arbitrary-modifiers.ts";
import { type Kind, type LabelledPattern, placesOf } from "./labels.ts";

// Changes to a pattern that break the format's schema, for property-based
// tests, as in `LABELLED_PATTERNS.chain(withBadValue("slug"))`: a value of a
// kind (labels.ts), wherever it is in the pattern, replaced by a value it
// can't be. What each kind can't be is in BAD_VALUES.

/** A pattern changed so that it no longer matches the schema. */
interface Broken {
	/** The changed pattern. */
	readonly document: Json;
	/** The JSON Pointers to where it was changed, for a failure to show. */
	readonly paths: readonly string[];
}

/** Text that isn't a slug. */
const NON_SLUGS = fc.oneof(
	fc.constantFrom("", "Slug", "two words", "-slug", "slug-", "a--b", "a_b"),
	fc.string({ unit: "binary" }).filter((string) => !SLUG_REGEX.test(string)),
);

/** Every value of every vocabulary, which a choice is one of. */
const CHOICES: ReadonlySet<Json> = new Set([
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

/** Finite numbers. */
const NUMBERS = fc.double({ noNaN: true, noDefaultInfinity: true });

/** Numbers that aren't positive: 0, -0 and below. */
const NON_POSITIVE_NUMBERS = fc.oneof(
	fc.constantFrom(0, -0),
	fc.double({ max: 0, noNaN: true, noDefaultInfinity: true }),
);

function isObject(value: Json): value is { readonly [key: string]: Json } {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** JSON values other than those `allowed` accepts. */
function otherThan(allowed: (value: Json) => boolean): fc.Arbitrary<Json> {
	return JSON_VALUES.filter((value) => !allowed(value));
}

/** Objects whose keys no object in the format has, `{}` included. */
const UNKNOWN_OBJECTS = fc
	.uniqueArray(fc.tuple(UNKNOWN_KEYS, JSON_VALUES), {
		maxLength: 2,
		selector: ([key]) => key,
	})
	// Object.fromEntries makes every key its own, even `__proto__`.
	.map((entries): Json => Object.fromEntries(entries));

/** Values a union of object variants can't be: an object of no variant, or a value that isn't an object. */
const NOT_OF_OBJECT_UNION = fc.oneof(
	UNKNOWN_OBJECTS,
	otherThan((value) => isObject(value)),
);

/** Values a union of numbers and object variants can't be. */
const NOT_OF_NUMBER_UNION = fc.oneof(
	UNKNOWN_OBJECTS,
	otherThan((value) => isObject(value) || typeof value === "number"),
);

/** An array's items, or none for any other value. */
function itemsOf(value: Json): readonly Json[] {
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
	readonly [K in Kind]: (value: Json) => fc.Arbitrary<Json>;
} = {
	slug: () =>
		fc.oneof(
			NON_SLUGS,
			otherThan((value) => typeof value === "string"),
		),
	text: () => otherThan((value) => typeof value === "string"),
	flag: () => otherThan((value) => typeof value === "boolean"),
	"positive number": () =>
		fc.oneof(
			NON_POSITIVE_NUMBERS,
			otherThan((value) => typeof value === "number"),
		),
	count: () =>
		fc.oneof(
			fc.constantFrom(0, -0),
			fc.integer({ max: 0 }),
			NUMBERS.filter((number) => !Number.isInteger(number)),
			otherThan((value) => typeof value === "number"),
		),
	choice: () => otherThan((value) => CHOICES.has(value)),
	constant: () => otherThan((value) => value === "flat"),
	// A stretch's end is a slug or null.
	"stretch end": () =>
		fc.oneof(
			NON_SLUGS,
			otherThan((value) => typeof value === "string" || value === null),
		),
	needle: () => NOT_OF_OBJECT_UNION,
	expression: () => NOT_OF_NUMBER_UNION,
	times: () => NOT_OF_NUMBER_UNION,
	operation: () =>
		fc.oneof(
			NOT_OF_OBJECT_UNION,
			// Both hold and pickUp have stitches, so it is of neither.
			JSON_VALUES.map((stitches): Json => ({ stitches })),
		),
	"row entry": () => NOT_OF_OBJECT_UNION,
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
 * (`hasPlaces(kind)`).
 *
 * @param kind - The kind of value to replace.
 */
function withBadValue(kind: Kind) {
	return (labelledPattern: LabelledPattern): fc.Arbitrary<Broken> => {
		const { pattern } = labelledPattern;
		return fc
			.constantFrom(...placesOf(kind, labelledPattern))
			.chain(({ steps, path, value }) =>
				BAD_VALUES[kind](value).map((bad) => ({
					document: changed(pattern, steps, () => bad),
					paths: [path],
				})),
			);
	};
}

/**
 * The pattern with from 2 to 4 of its values of a kind, at any depth, each
 * replaced by a value that kind can't be. Values of the kind mustn't hold
 * each other, as slugs don't, and the pattern must have 2
 * (`hasPlaces(kind, 2)`).
 *
 * @param kind - The kind of value to replace.
 */
function withBadValues(kind: Kind) {
	return (labelledPattern: LabelledPattern): fc.Arbitrary<Broken> => {
		const { pattern } = labelledPattern;
		const places = placesOf(kind, labelledPattern);
		return fc
			.subarray(places, {
				minLength: 2,
				maxLength: Math.min(4, places.length),
			})
			.chain((chosen) =>
				fc
					.tuple(...chosen.map(({ value }) => BAD_VALUES[kind](value)))
					.map((bad) => ({
						document: chosen.reduce(
							(changing: Json, { steps }, index) =>
								changed(changing, steps, () => bad[index] ?? null),
							pattern,
						),
						paths: chosen.map(({ path }) => path),
					})),
			);
	};
}

export { withBadValue, withBadValues };
