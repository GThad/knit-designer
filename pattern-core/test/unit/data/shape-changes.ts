import { fc } from "@fast-check/vitest";
import { SLUG_REGEX } from "../../../src/model/schema/common.ts";
import {
	changed,
	JSON_VALUES,
	type Json,
	UNKNOWN_KEYS,
} from "./arbitrary-modifiers.ts";
import {
	isBounded,
	isConstant,
	isEnumerated,
	isInObjectUnion,
	isInSharingUnion,
	isInUnion,
	isObject,
	isSlug,
	isTuple,
	isTyped,
	jsonTypeOf,
	type Place,
	placesIn,
	type Schema,
	sharedKeys,
	suitsType,
	type Union,
} from "./schema-places.ts";

// Changes to a pattern that break the format's schema in one way, for
// property-based tests, as in `PATTERNS.chain(withNonSlug)`. Each is made at
// any place in the pattern where its keyword applies, found by walking the
// schema (schema-places.ts), so the changes keep up as the schema grows. A
// change that needs a kind of place a pattern may not have says so; filter
// the patterns with `hasPlaces` first, as in
// `PATTERNS.filter(hasPlaces(isTuple)).chain(withWrongTupleLength)`.

/** A pattern with one of its values replaced. */
interface Replaced {
	/** The changed pattern. */
	readonly document: Json;
	/** The replaced value's place, as it was in the pattern. */
	readonly place: Place;
}

/** A pattern with a property removed from one of its objects. */
interface Removed {
	/** The changed pattern. */
	readonly document: Json;
	/** The removed property's key. */
	readonly key: string;
	/** The JSON Pointer to the object it was removed from. */
	readonly path: string;
}

/** A pattern with a value in a union replaced, and the union. */
interface ReplacedInUnion {
	/** The changed pattern. */
	readonly document: Json;
	/** The JSON Pointer to the replaced value. */
	readonly path: string;
	/** The union the value is in, as the schema has it. */
	readonly union: Schema;
}

/** A pattern with a tuple made longer or shorter. */
interface Resized {
	/** The changed pattern. */
	readonly document: Json;
	/** The JSON Pointer to the tuple. */
	readonly path: string;
	/** How many items the tuple must have. */
	readonly length: number;
}

/** The mistakes {@link withSeveralMistakes} makes: a slug that isn't one, and a positive number that isn't. */
const MISTAKE_NAMES = ["slug", "notPositive"] as const;

/** One of the {@link MISTAKE_NAMES}. */
type Mistake = (typeof MISTAKE_NAMES)[number];

/** A pattern with several of its values replaced. */
interface Mistaken {
	/** The changed pattern. */
	readonly document: Json;
	/** Each mistake and the JSON Pointer to it, in document order. */
	readonly mistakes: readonly {
		readonly mistake: Mistake;
		readonly path: string;
	}[];
}

/** Strings that aren't slugs. */
const NON_SLUGS = fc.oneof(
	fc.constantFrom("", "Slug", "two words", "-slug", "slug-", "a--b", "a_b"),
	fc.string({ unit: "binary" }).filter((string) => !SLUG_REGEX.test(string)),
);

/** Finite numbers that aren't whole, from `min` up. */
function fractions(min: number): fc.Arbitrary<number> {
	return fc
		.double({ min, noNaN: true, noDefaultInfinity: true })
		.filter((number) => !Number.isInteger(number));
}

/**
 * Values of another JSON type than `type`. A value not of type integer is
 * from 1 up, so that it is only of the wrong type, and not also below an
 * integer's minimum.
 */
function otherTypes(type: string | undefined): fc.Arbitrary<Json> {
	const others = JSON_VALUES.filter((value) => !suitsType(value, type));
	if (type === "integer") {
		return fc.oneof(others, fractions(1));
	}
	return others;
}

/** Replaces the value at one of `places` with a value from `replacements`. */
function replacedAt(
	document: Json,
	places: readonly Place[],
	replacements: (place: Place) => fc.Arbitrary<Json>,
): fc.Arbitrary<Replaced> {
	return fc.constantFrom(...places).chain((place) =>
		replacements(place).map((replacement) => ({
			document: changed(document, place.steps, () => replacement),
			place,
		})),
	);
}

/**
 * A property's removal that leaves an object only its own variant names a
 * key of: some keys left, and none that another variant of its union names.
 * Leaving no keys, or one another variant names, is a different mistake:
 * an object of no variant, or of several.
 */
function leavesItsVariant(place: Place, key: string): boolean {
	if (!isObject(place.value)) {
		return false;
	}
	const left = Object.keys(place.value).filter((other) => other !== key);
	const others =
		place.union?.variants.filter((variant) => variant !== place.schema) ?? [];
	return (
		place.union === undefined ||
		(left.length > 0 &&
			!left.some((other) =>
				others.some((variant) =>
					Object.hasOwn(variant.properties ?? {}, other),
				),
			))
	);
}

/**
 * The properties a pattern's objects have that {@link withoutProperty} can
 * remove: any but the pattern's version, which has its own rule.
 */
function removablesIn(document: Json): { place: Place; key: string }[] {
	return placesIn(document).flatMap((place) => {
		if (place.schema.properties === undefined || !isObject(place.value)) {
			return [];
		}
		return Object.keys(place.value)
			.filter((key) => place.path !== "" || key !== "version")
			.filter((key) => leavesItsVariant(place, key))
			.map((key) => ({ place, key }));
	});
}

/**
 * The pattern with a value of a JSON type, outside a union, replaced by one
 * of another type: text, a number, a whole number, true or false, an
 * object, an array or null. Every pattern has one.
 */
function withWrongType(document: Json): fc.Arbitrary<Replaced> {
	return replacedAt(document, placesIn(document).filter(isTyped), (place) =>
		otherTypes(place.schema.type),
	);
}

/**
 * The pattern with a value from a list of values replaced by any other JSON
 * value. The pattern must have one (`hasPlaces(isEnumerated)`).
 */
function withValueOutsideEnum(document: Json): fc.Arbitrary<Replaced> {
	return replacedAt(
		document,
		placesIn(document).filter(isEnumerated),
		(place) =>
			JSON_VALUES.filter((value) => !place.schema.enum?.includes(value)),
	);
}

/**
 * The pattern with a value that must be one value, other than the version,
 * replaced by any other value of the same JSON type. Every pattern has one.
 */
function withWrongConstant(document: Json): fc.Arbitrary<Replaced> {
	return replacedAt(document, placesIn(document).filter(isConstant), (place) =>
		JSON_VALUES.filter(
			(value) =>
				value !== place.schema.const && jsonTypeOf(value) === place.schema.type,
		),
	);
}

/**
 * The pattern with a value that must be one value, other than the version,
 * replaced by a value of another JSON type. Every pattern has one.
 */
function withConstantOfWrongType(document: Json): fc.Arbitrary<Replaced> {
	return replacedAt(document, placesIn(document).filter(isConstant), (place) =>
		otherTypes(place.schema.type),
	);
}

/**
 * The pattern with a number that has a lower bound replaced by a number
 * below it: up to the bound for an exclusive one, 0 and -0 included, and
 * whole numbers below it for an integer's minimum. The pattern must have
 * one (`hasPlaces(isBounded)`).
 */
function withNumberOutOfRange(document: Json): fc.Arbitrary<Replaced> {
	return replacedAt(document, placesIn(document).filter(isBounded), (place) => {
		const { exclusiveMinimum, minimum = 0 } = place.schema;
		if (exclusiveMinimum !== undefined) {
			return fc.oneof(
				fc.constantFrom(exclusiveMinimum, -0, -1),
				fc.double({
					max: exclusiveMinimum,
					noNaN: true,
					noDefaultInfinity: true,
				}),
			);
		}
		return fc.oneof(
			fc.constantFrom(minimum - 1, -0),
			fc.integer({ max: minimum - 1 }),
		);
	});
}

/**
 * The pattern with a slug, or a reference to one, replaced by text that
 * isn't a slug. Every pattern has one: its own slug.
 */
function withNonSlug(document: Json): fc.Arbitrary<Replaced> {
	return replacedAt(
		document,
		placesIn(document).filter(isSlug),
		() => NON_SLUGS,
	);
}

/**
 * The pattern without one of the properties of one of its objects, at any
 * depth, leaving an object only its own variant names a key of. Every
 * pattern has one: its own properties.
 */
function withoutProperty(document: Json): fc.Arbitrary<Removed> {
	return fc.constantFrom(...removablesIn(document)).map(({ place, key }) => ({
		document: changed(document, place.steps, (value) => {
			if (!isObject(value)) {
				return value;
			}
			return Object.fromEntries(
				Object.entries(value).filter(([other]) => other !== key),
			);
		}),
		key,
		path: place.path,
	}));
}

/** An array's items, or none for any other value. */
function itemsOf(value: Json): readonly Json[] {
	if (Array.isArray(value)) {
		return value;
	}
	return [];
}

/**
 * The pattern with a tuple's items cut short, or more items of any JSON
 * value added to it. The pattern must have a tuple (`hasPlaces(isTuple)`).
 */
function withWrongTupleLength(document: Json): fc.Arbitrary<Resized> {
	return fc
		.constantFrom(...placesIn(document).filter(isTuple))
		.chain((place) => {
			const items = itemsOf(place.value);
			return fc
				.oneof(
					fc.subarray(items, { maxLength: items.length - 1 }),
					fc
						.array(JSON_VALUES, { minLength: 1, maxLength: 3 })
						.map((extra) => [...items, ...extra]),
				)
				.map((resized) => ({
					document: changed(document, place.steps, () => resized),
					path: place.path,
					length: items.length,
				}));
		});
}

/** Replaces a value in a union with a value from `replacements`. */
function replacedInUnion(
	document: Json,
	isPlace: (place: Place) => boolean,
	replacements: (union: Union) => fc.Arbitrary<Json>,
): fc.Arbitrary<ReplacedInUnion> {
	return fc
		.constantFrom(...placesIn(document).filter(isPlace))
		.chain(({ steps, path, union }) => {
			const { schema = {}, variants = [] } = union ?? {};
			return replacements({ schema, variants }).map((replacement) => ({
				document: changed(document, steps, () => replacement),
				path,
				union: schema,
			}));
		});
}

/**
 * The pattern with a value in a union of object variants replaced by an
 * object whose keys no variant names, `{}` included. The pattern must have
 * one (`hasPlaces(isInObjectUnion)`).
 */
function withObjectOfNoVariant(document: Json): fc.Arbitrary<ReplacedInUnion> {
	return replacedInUnion(document, isInObjectUnion, () =>
		fc
			.uniqueArray(fc.tuple(UNKNOWN_KEYS, JSON_VALUES), {
				maxLength: 2,
				selector: ([key]) => key,
			})
			// Object.fromEntries makes every key its own, even `__proto__`.
			.map((entries) => Object.fromEntries(entries)),
	);
}

/**
 * The pattern with a value in a union replaced by an object whose one key
 * several of the union's variants name, such as `{ "stitches": … }`, which
 * both `hold` and `pickUp` have. The pattern must have such a union
 * (`hasPlaces(isInSharingUnion)`).
 */
function withObjectOfSeveralVariants(
	document: Json,
): fc.Arbitrary<ReplacedInUnion> {
	return replacedInUnion(document, isInSharingUnion, (union) =>
		fc
			.tuple(fc.constantFrom(...sharedKeys(union)), JSON_VALUES)
			.map(([key, value]) => Object.fromEntries([[key, value]])),
	);
}

/**
 * The pattern with a value in a union replaced by a value that isn't an
 * object, of a JSON type none of the union's variants has, such as `null`
 * for an expression or a number for a stretch's `from`. The pattern must
 * have a union (`hasPlaces(isInUnion)`).
 */
function withNonObjectOfNoVariant(
	document: Json,
): fc.Arbitrary<ReplacedInUnion> {
	return replacedInUnion(document, isInUnion, (union) =>
		JSON_VALUES.filter(
			(value) =>
				!(
					isObject(value) ||
					union.variants.some(({ type }) => suitsType(value, type))
				),
		),
	);
}

/** A replacement for each mistake, and the places it can be made at. */
const MISTAKES: {
	readonly [M in Mistake]: {
		readonly isPlace: (place: Place) => boolean;
		readonly values: fc.Arbitrary<Json>;
	};
} = {
	slug: { isPlace: isSlug, values: NON_SLUGS },
	notPositive: {
		isPlace: (place) => place.schema.exclusiveMinimum === 0,
		values: fc.constantFrom(0, -1),
	},
};

/**
 * The pattern with from 2 to 4 of its slugs and positive numbers, at any
 * depth, each replaced by a wrong one. The pattern must have 2
 * ({@link hasMistakables}).
 */
function withSeveralMistakes(document: Json): fc.Arbitrary<Mistaken> {
	const mistakable = placesIn(document).flatMap((place) =>
		MISTAKE_NAMES.filter((mistake) => MISTAKES[mistake].isPlace(place)).map(
			(mistake) => ({ mistake, values: MISTAKES[mistake].values, place }),
		),
	);
	return fc
		.subarray(mistakable, {
			minLength: 2,
			maxLength: Math.min(4, mistakable.length),
		})
		.chain((chosen) =>
			fc.tuple(...chosen.map(({ values }) => values)).map((replacements) => ({
				document: chosen.reduce(
					(changing: Json, { place }, index) =>
						changed(changing, place.steps, () => replacements[index] ?? null),
					document,
				),
				// fc.subarray keeps the order places are in, which is document order.
				mistakes: chosen.map(({ mistake, place }) => ({
					mistake,
					path: place.path,
				})),
			})),
		);
}

/** Whether a pattern has 2 places for a mistake, which {@link withSeveralMistakes} needs. */
function hasMistakables(document: Json): boolean {
	return (
		placesIn(document).filter((place) =>
			MISTAKE_NAMES.some((mistake) => MISTAKES[mistake].isPlace(place)),
		).length >= 2
	);
}

export type { Mistake };
export {
	hasMistakables,
	withConstantOfWrongType,
	withNonObjectOfNoVariant,
	withNonSlug,
	withNumberOutOfRange,
	withObjectOfNoVariant,
	withObjectOfSeveralVariants,
	withoutProperty,
	withSeveralMistakes,
	withValueOutsideEnum,
	withWrongConstant,
	withWrongTupleLength,
	withWrongType,
};
