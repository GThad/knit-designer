import { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../src/index.ts";
import { SLUG_REGEX } from "../../../src/model/schema/common.ts";
import { PATTERNS } from "./arbitraries.ts";

// Arbitraries of documents that are patterns but for one change, for read's
// property-based tests, and the helpers that find places in a document and
// change it there.

/** A key or index on the way to a value in a JSON document. */
type Step = string | number;

/** A value in a document: the steps to it from the top, and its JSON Pointer. */
interface Place {
	readonly steps: readonly Step[];
	readonly path: string;
	readonly value: unknown;
	/** Whether the value is a record: an object whose keys are data, such as perSize's sizes. */
	readonly record: boolean;
}

/** A document with an entry added to one of its objects. */
interface Added {
	readonly document: unknown;
	/** The entry's key. */
	readonly key: string;
	/** The JSON Pointer to the object the entry is in. */
	readonly path: string;
}

/** A document with a top-level property removed. */
interface Removed {
	readonly document: unknown;
	/** The removed property's key. */
	readonly key: string;
}

/** The keys of the format's records: perSize, keyed by size, and a size's measurements. */
const RECORD_KEYS: ReadonlySet<string> = new Set(["perSize", "measurements"]);

/** An array index in a JSON Pointer. */
const INDEX = /^(?:0|[1-9][0-9]*)$/u;

/**
 * The keys every plain object inherits, such as `constructor` and
 * `__proto__`: a check of whether an object has a key that uses `in` finds
 * them on every object.
 */
const INHERITED_KEYS = Object.getOwnPropertyNames(Object.prototype);

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** The JSON Pointer to a key or index inside the value at `path`. */
const pointer = (path: string, step: Step): string =>
	`${path}/${String(step).replaceAll("~", "~0").replaceAll("/", "~1")}`;

/**
 * Every value in a document, the document itself first. A pattern's
 * `measurements` is an array, so only a size's is a record; a record's own
 * entries are never records, so a measurement named `measurements` isn't one.
 */
const placesIn = (
	value: unknown,
	steps: readonly Step[] = [],
	path = "",
	record = false,
): Place[] => {
	const here: Place = { steps, path, value, record };
	if (Array.isArray(value)) {
		return [
			here,
			...value.flatMap((item: unknown, index) =>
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
};

/** A copy of a document with the value at `steps` changed. */
const changed = (
	value: unknown,
	steps: readonly Step[],
	change: (value: unknown) => unknown,
): unknown => {
	const [step, ...rest] = steps;
	if (step === undefined) {
		return change(value);
	}
	if (Array.isArray(value)) {
		return value.map((item: unknown, index) => {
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
};

const withEntry =
	(key: string, entry: unknown) =>
	(value: unknown): unknown => {
		if (!isObject(value)) {
			return value;
		}
		return Object.fromEntries([...Object.entries(value), [key, entry]]);
	};

/**
 * Whether a JSON Pointer points into a document: at a value in it, or at a
 * key missing from one of its objects.
 *
 * @param document - A parsed JSON document.
 * @param path - A JSON Pointer; the empty string is the whole document.
 */
const pointsInto = (document: unknown, path: string): boolean => {
	if (path === "") {
		return true;
	}
	const steps = path
		.split("/")
		.slice(1)
		.map((step) => step.replaceAll("~1", "/").replaceAll("~0", "~"));
	let value = document;
	for (const [index, step] of steps.entries()) {
		const last = index === steps.length - 1;
		if (
			Array.isArray(value) &&
			INDEX.test(step) &&
			Number(step) < value.length
		) {
			value = value[Number(step)];
		} else if (isObject(value) && (last || Object.hasOwn(value, step))) {
			value = value[step];
		} else {
			return false;
		}
	}
	return true;
};

/**
 * A value with its objects' keys in any order, except a record's, whose
 * order is data.
 */
const scrambled = (value: unknown, record = false): fc.Arbitrary<unknown> => {
	if (Array.isArray(value)) {
		return fc.tuple(...value.map((item: unknown) => scrambled(item)));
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
};

/** A pattern, in schema order, and the same pattern with its objects' keys in any order. */
const SCRAMBLED_PATTERNS: fc.Arbitrary<{
	readonly pattern: Pattern;
	readonly scrambled: Pattern;
}> = PATTERNS.chain((pattern) =>
	scrambled(pattern).map((document) => ({
		pattern,
		// Moving keys changes no value, so the document is a pattern too.
		scrambled: document as Pattern,
	})),
);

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

/** A pattern with an entry of any value added to one of its objects, under a key no object in the format has. */
const WITH_UNKNOWN_PROPERTY: fc.Arbitrary<Added> = fc
	.tuple(PATTERNS, UNKNOWN_KEYS, fc.jsonValue())
	.chain(([pattern, key, entry]) =>
		fc
			.constantFrom(
				...placesIn(pattern).filter(
					(place) => isObject(place.value) && !place.record,
				),
			)
			.map((place) => ({
				document: changed(pattern, place.steps, withEntry(key, entry)),
				key,
				path: place.path,
			})),
	);

/** A pattern with an entry of any value added to one of its records, under a key that isn't a slug. */
const WITH_NON_SLUG_KEY: fc.Arbitrary<Added> = fc
	.tuple(
		// Only patterns with sizes or perSize expressions have records.
		PATTERNS.filter((pattern) =>
			placesIn(pattern).some((place) => place.record),
		),
		NON_SLUG_KEYS,
		fc.jsonValue(),
	)
	.chain(([pattern, key, entry]) =>
		fc
			.constantFrom(...placesIn(pattern).filter((place) => place.record))
			.map((place) => ({
				document: changed(pattern, place.steps, withEntry(key, entry)),
				key,
				path: place.path,
			})),
	);

/** A pattern without one of its top-level properties other than its version. */
const WITHOUT_PROPERTY: fc.Arbitrary<Removed> = PATTERNS.chain((pattern) =>
	fc
		.constantFrom(...Object.keys(pattern).filter((key) => key !== "version"))
		.map((key) => ({
			document: Object.fromEntries(
				Object.entries(pattern).filter(([other]) => other !== key),
			),
			key,
		})),
);

/** A pattern with any one of its values, or the whole pattern, replaced by any JSON value. */
const WITH_ANY_VALUE: fc.Arbitrary<unknown> = fc
	.tuple(PATTERNS, fc.jsonValue())
	.chain(([pattern, replacement]) =>
		fc
			.constantFrom(...placesIn(pattern))
			.map((place) => changed(pattern, place.steps, () => replacement)),
	);

export {
	pointer,
	pointsInto,
	SCRAMBLED_PATTERNS,
	WITH_ANY_VALUE,
	WITH_NON_SLUG_KEY,
	WITH_UNKNOWN_PROPERTY,
	WITHOUT_PROPERTY,
};
