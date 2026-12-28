import { fc } from "@fast-check/vitest";
import { SLUG_REGEX } from "../../../src/model/schema/common.ts";

// Changes to JSON documents, for property-based tests: each takes a document
// and gives an arbitrary of the document changed in one way, for `chain`, as
// in `PATTERNS.chain(withUnknownProperty)`. Each change picks where and how at
// random, which is why they chain rather than map. They work on any document;
// what a change means for a pattern is up to the test that makes it.

/** A JSON value, read-only, as a document and every value in it are. */
type Json = null | boolean | number | string | readonly Json[] | JsonObject;

/** A JSON object. */
interface JsonObject {
	readonly [key: string]: Json;
}

/** A key or index on the way to a value in a JSON document. */
type Step = string | number;

/** A value in a document: the steps to it from the top, and its JSON Pointer. */
interface Place {
	readonly steps: readonly Step[];
	readonly path: string;
	readonly value: Json;
	/** Whether the value is a record: an object whose keys are data, such as perSize's sizes. */
	readonly record: boolean;
}

/** A document with an entry added to one of its objects. */
interface Added {
	/** The changed document. */
	readonly document: Json;
	/** The entry's key. */
	readonly key: string;
	/** The JSON Pointer to the object the entry is in. */
	readonly path: string;
}

/** A document with a property removed from one of its objects. */
interface Removed {
	/** The changed document. */
	readonly document: Json;
	/** The removed property's key. */
	readonly key: string;
	/** The JSON Pointer to the object it was removed from. */
	readonly path: string;
}

/** A document with one of its values replaced. */
interface Replaced {
	/** The changed document. */
	readonly document: Json;
	/** The JSON Pointer to the replaced value. */
	readonly path: string;
}

/** A document with its objects' keys moved. */
interface Scrambled<Document> {
	/** The document as it was. */
	readonly original: Document;
	/** The same values, with the keys in another order. */
	readonly document: Document;
}

/** The keys of the format's records: perSize, keyed by size, and a size's measurements. */
const RECORD_KEYS: ReadonlySet<string> = new Set(["perSize", "measurements"]);

/**
 * The keys every plain object inherits, such as `constructor` and
 * `__proto__`: a check of whether an object has a key that uses `in` finds
 * them on every object.
 */
const INHERITED_KEYS = Object.getOwnPropertyNames(Object.prototype);

function isObject(value: Json | undefined): value is JsonObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The JSON Pointer to a key or index inside the value at `path`. */
function pointer(path: string, step: Step): string {
	return `${path}/${String(step).replaceAll("~", "~0").replaceAll("/", "~1")}`;
}

/**
 * Every value in a document, the document itself first. A pattern's
 * `measurements` is an array, so only a size's is a record; a record's own
 * entries are never records, so a measurement named `measurements` isn't one.
 */
function placesIn(
	value: Json,
	steps: readonly Step[] = [],
	path = "",
	record = false,
): Place[] {
	const here: Place = { steps, path, value, record };
	if (Array.isArray(value)) {
		return [
			here,
			...value.flatMap((item: Json, index) =>
				placesIn(item, [...steps, index], pointer(path, index)),
			),
		];
	}
	if (isObject(value)) {
		return [
			here,
			...Object.entries(value).flatMap(([key, item]) =>
				placesIn(
					item,
					[...steps, key],
					pointer(path, key),
					!record && RECORD_KEYS.has(key) && isObject(item),
				),
			),
		];
	}
	return [here];
}

/** A copy of a document with the value at `steps` changed. */
function changed(
	value: Json,
	steps: readonly Step[],
	change: (value: Json) => Json,
): Json {
	const [step, ...rest] = steps;
	if (step === undefined) {
		return change(value);
	}
	if (Array.isArray(value)) {
		return value.map((item: Json, index) => {
			if (index !== step) {
				return item;
			}
			return changed(item, rest, change);
		});
	}
	if (isObject(value)) {
		// Object.fromEntries makes every key its own, even `__proto__`.
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => {
				if (key !== step) {
					return [key, item];
				}
				return [key, changed(item, rest, change)];
			}),
		);
	}
	return value;
}

function withEntry(key: string, entry: Json): (value: Json) => Json {
	return (value: Json): Json => {
		if (!isObject(value)) {
			return value;
		}
		return Object.fromEntries([...Object.entries(value), [key, entry]]);
	};
}

/**
 * A value with its objects' keys in any order, except a record's, whose
 * order is data.
 */
function scrambled(value: Json, record = false): fc.Arbitrary<Json> {
	if (Array.isArray(value)) {
		return fc.tuple(...value.map((item: Json) => scrambled(item)));
	}
	if (!isObject(value)) {
		return fc.constant(value);
	}
	const entries = fc.tuple(
		...Object.entries(value).map(([key, item]) =>
			fc.tuple(
				fc.constant(key),
				scrambled(item, !record && RECORD_KEYS.has(key) && isObject(item)),
			),
		),
	);
	if (record) {
		return entries.map((ordered) => Object.fromEntries(ordered));
	}
	return entries
		.chain((ordered) =>
			fc.shuffledSubarray(ordered, { minLength: ordered.length }),
		)
		.map((shuffled) => Object.fromEntries(shuffled));
}

/**
 * Any JSON value. fast-check types its objects' values as optional, though
 * it never generates `undefined`, so they are narrowed here to JSON's.
 */
const JSON_VALUES = fc.jsonValue() as fc.Arbitrary<Json>;

/** Keys no object in the format has: inherited ones, and any with a space, which no property's name has. */
const UNKNOWN_KEYS = fc.oneof(
	fc.constantFrom(...INHERITED_KEYS),
	fc.string({ unit: "binary" }).map((key) => `unknown ${key}`),
);

/** Keys that aren't slugs, including inherited ones that aren't. */
const NON_SLUG_KEYS = fc.oneof(
	fc.constantFrom(...INHERITED_KEYS.filter((key) => !SLUG_REGEX.test(key))),
	fc.string({ unit: "binary" }).filter((key) => !SLUG_REGEX.test(key)),
);

/** Adds an entry of any value, under a key from `keys`, to one of `places`. */
function withEntryIn(
	document: Json,
	places: readonly Place[],
	keys: fc.Arbitrary<string>,
): fc.Arbitrary<Added> {
	return fc
		.tuple(fc.constantFrom(...places), keys, JSON_VALUES)
		.map(([place, key, entry]) => ({
			document: changed(document, place.steps, withEntry(key, entry)),
			key,
			path: place.path,
		}));
}

/**
 * Whether a document has a record, which {@link withNonSlugKey} needs: a
 * pattern has one only with sizes or perSize expressions.
 */
function hasRecords(document: Json): boolean {
	return placesIn(document).some((place) => place.record);
}

/**
 * The document with its objects' keys in any order, except a record's,
 * whose order is data. Moving keys changes no value, so the document keeps
 * its type.
 */
function withKeysScrambled<Document extends Json>(
	document: Document,
): fc.Arbitrary<Scrambled<Document>> {
	return scrambled(document).map((moved) => ({
		original: document,
		document: moved as Document,
	}));
}

/**
 * The document with an entry of any value added to one of its objects that
 * isn't a record, under a key no object in the format has.
 */
function withUnknownProperty(document: Json): fc.Arbitrary<Added> {
	return withEntryIn(
		document,
		placesIn(document).filter(
			(place) => isObject(place.value) && !place.record,
		),
		UNKNOWN_KEYS,
	);
}

/**
 * The document with an entry of any value added to one of its records,
 * under a key that isn't a slug. The document must have a record
 * ({@link hasRecords}).
 */
function withNonSlugKey(document: Json): fc.Arbitrary<Added> {
	return withEntryIn(
		document,
		placesIn(document).filter((place) => place.record),
		NON_SLUG_KEYS,
	);
}

/**
 * The document without one of the properties of one of its objects that
 * isn't a record, at any depth, other than its own properties in `except`.
 * The document must have one.
 *
 * @param except - The document's own properties to keep.
 */
function withoutProperty({ except }: { readonly except: readonly string[] }) {
	return (document: Json): fc.Arbitrary<Removed> => {
		const removables = placesIn(document).flatMap((place) => {
			const { value } = place;
			if (!isObject(value) || place.record) {
				return [];
			}
			return Object.keys(value)
				.filter((key) => place.path !== "" || !except.includes(key))
				.map((key) => ({ place, key }));
		});
		return fc.constantFrom(...removables).map(({ place, key }) => ({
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
	};
}

/** The document with any one of its values, or the whole of it, replaced by any JSON value. */
function withAnyValue(document: Json): fc.Arbitrary<Replaced> {
	return fc
		.tuple(fc.constantFrom(...placesIn(document)), JSON_VALUES)
		.map(([place, replacement]) => ({
			document: changed(document, place.steps, () => replacement),
			path: place.path,
		}));
}

export type { Json, Step };
export {
	changed,
	hasRecords,
	JSON_VALUES,
	pointer,
	UNKNOWN_KEYS,
	withAnyValue,
	withKeysScrambled,
	withNonSlugKey,
	withoutProperty,
	withUnknownProperty,
};
