import { fc } from "@fast-check/vitest";
import {
	MAX_SLUG_LENGTH,
	SLUG_REGEX,
} from "../../../../src/model/schema/common.ts";
import { isObject, JSON_VALUES, type JsonValue } from "./json.ts";

// Modifiers of documents, for property-based tests: each takes a
// document and gives an arbitrary of the document modified in one way, for
// `chain`, as in `PATTERNS.chain(withUnknownProperty)`. Each modifier picks
// where and how at random, which is why they chain rather than map. They work
// on any document; what a modification means for a pattern is up to the test
// that makes it. Each picks a node and a change for it (`modifiedAt`), which
// bad-values.ts builds its modifiers with too.

/** The keys and indices to a value in a document, from the top. */
type Path = readonly (string | number)[];

/** A value in a document, and the path to it. */
interface Node {
	readonly path: Path;
	readonly value: JsonValue;
	/** Whether the value is a record: an object whose keys are data, such as perSize's sizes. */
	readonly record: boolean;
}

/** A document modified at one of its nodes. */
interface Modified {
	/** The modified document. */
	readonly document: JsonValue;
	/** The path to the node it was modified at, for a failure to show. */
	readonly path: Path;
}

/** What a modification does to the value at a node. */
type Change = (value: JsonValue) => JsonValue;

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
 * Whether the value under `key` is a record: a pattern's `measurements` is
 * an array, so only a size's is one, and a record's own entries are never
 * records, so a measurement named `measurements` isn't one.
 */
function isRecordAt(key: string, value: JsonValue, inRecord: boolean): boolean {
	return !inRecord && RECORD_KEYS.has(key) && isObject(value);
}

/**
 * Every value in a document, the document itself first.
 */
function nodesIn(value: JsonValue, path: Path = [], record = false): Node[] {
	const here: Node = { path, value, record };
	if (Array.isArray(value)) {
		return [
			here,
			...value.flatMap((item: JsonValue, index) =>
				nodesIn(item, [...path, index]),
			),
		];
	}
	if (isObject(value)) {
		return [
			here,
			...Object.entries(value).flatMap(([key, item]) =>
				nodesIn(item, [...path, key], isRecordAt(key, item, record)),
			),
		];
	}
	return [here];
}

/** A copy of a document with the value at `path` modified. */
function modified(value: JsonValue, path: Path, change: Change): JsonValue {
	const [first, ...rest] = path;
	if (first === undefined) {
		return change(value);
	}
	if (Array.isArray(value)) {
		return value.map((item: JsonValue, index) => {
			if (index !== first) {
				return item;
			}
			return modified(item, rest, change);
		});
	}
	if (isObject(value)) {
		// Object.fromEntries makes every key its own, even `__proto__`.
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => {
				if (key !== first) {
					return [key, item];
				}
				return [key, modified(item, rest, change)];
			}),
		);
	}
	return value;
}

/**
 * The keys every plain object inherits, such as `constructor` and
 * `__proto__`: a check of whether an object has a key that uses `in` finds
 * them on every object.
 */
const INHERITED_KEYS = Object.getOwnPropertyNames(Object.prototype);

/**
 * A value with its objects' keys in any order, except a record's, whose
 * order is data.
 */
function scrambled(value: JsonValue, record = false): fc.Arbitrary<JsonValue> {
	if (Array.isArray(value)) {
		return fc.tuple(...value.map((item: JsonValue) => scrambled(item)));
	}
	if (!isObject(value)) {
		return fc.constant(value);
	}
	const entries = fc.tuple(
		...Object.entries(value).map(([key, item]) =>
			fc.tuple(
				fc.constant(key),
				scrambled(item, isRecordAt(key, item, record)),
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

/** Keys no object in the format has: inherited ones, and any with a space, which no property's name has. */
const UNKNOWN_KEYS = fc.oneof(
	fc.constantFrom(...INHERITED_KEYS),
	fc.string({ unit: "binary" }).map((key) => `unknown ${key}`),
);

/** Keys that aren't slugs, including inherited ones that aren't and one too long. */
const NON_SLUG_KEYS = fc.oneof(
	fc.constantFrom(
		...INHERITED_KEYS.filter((key) => !SLUG_REGEX.test(key)),
		"a".repeat(MAX_SLUG_LENGTH + 1),
	),
	fc.string({ unit: "binary" }).filter((key) => !SLUG_REGEX.test(key)),
);

/**
 * The document modified at any one of `nodes`, which must have one, by any
 * change `changes` gives for that node.
 */
function modifiedAt<Of extends { readonly path: Path }>(
	document: JsonValue,
	nodes: readonly Of[],
	changes: (node: Of) => fc.Arbitrary<Change>,
): fc.Arbitrary<Modified> {
	return fc.constantFrom(...nodes).chain((node) =>
		changes(node).map((change) => ({
			document: modified(document, node.path, change),
			path: node.path,
		})),
	);
}

/** Changes that add an entry of any value, under a key from `keys`, to an object. */
function addingEntries(keys: fc.Arbitrary<string>): fc.Arbitrary<Change> {
	return fc.tuple(keys, JSON_VALUES).map(([key, entry]) => (value) => {
		if (!isObject(value)) {
			return value;
		}
		return Object.fromEntries([...Object.entries(value), [key, entry]]);
	});
}

/** The change that removes the property `key` from an object. */
function removing(key: string): Change {
	return (value) => {
		if (!isObject(value)) {
			return value;
		}
		return Object.fromEntries(
			Object.entries(value).filter(([other]) => other !== key),
		);
	};
}

/** The change that replaces a value by `replacement`. */
function replacingBy(replacement: JsonValue): Change {
	return () => replacement;
}

/** The document's objects that aren't records. */
function objectsIn(document: JsonValue): Node[] {
	return nodesIn(document).filter(
		(node) => isObject(node.value) && !node.record,
	);
}

/**
 * Whether a document has a record, which {@link withNonSlugKey} needs: a
 * pattern has one only with sizes or perSize expressions.
 */
function hasRecords(document: JsonValue): boolean {
	return nodesIn(document).some((node) => node.record);
}

/**
 * The document with its objects' keys in any order, except a record's,
 * whose order is data. Moving keys changes no value, so the document keeps
 * its type.
 */
function withKeysScrambled<Document extends JsonValue>(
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
function withUnknownProperty(document: JsonValue): fc.Arbitrary<Modified> {
	return modifiedAt(document, objectsIn(document), () =>
		addingEntries(UNKNOWN_KEYS),
	);
}

/**
 * The document with an entry of any value added to one of its records,
 * under a key that isn't a slug. The document must have a record
 * ({@link hasRecords}).
 */
function withNonSlugKey(document: JsonValue): fc.Arbitrary<Modified> {
	return modifiedAt(
		document,
		nodesIn(document).filter((node) => node.record),
		() => addingEntries(NON_SLUG_KEYS),
	);
}

/**
 * The document without one of the properties of one of its objects that
 * isn't a record, at any depth. The document must have one.
 */
function withoutProperty(document: JsonValue): fc.Arbitrary<Modified> {
	const removables = objectsIn(document).flatMap(({ path, value }) => {
		if (!isObject(value)) {
			return [];
		}
		const keys = Object.keys(value);
		if (keys.length === 0) {
			return [];
		}
		return [{ path, keys }];
	});
	return modifiedAt(document, removables, ({ keys }) =>
		fc.constantFrom(...keys).map(removing),
	);
}

/** The document with any one of its values, or the whole of it, replaced by any JSON value. */
function withAnyValue(document: JsonValue): fc.Arbitrary<Modified> {
	return modifiedAt(document, nodesIn(document), () =>
		JSON_VALUES.map(replacingBy),
	);
}

/** The value at `path` in `value`. */
function valueAt(value: JsonValue, path: Path): JsonValue {
	let current: JsonValue = value;
	for (const key of path) {
		// A path in a document only goes through its arrays and objects.
		current = (current as Record<string | number, JsonValue>)[key] as JsonValue;
	}
	return current;
}

export type { Modified, Path };

export {
	hasRecords,
	isRecordAt,
	modified,
	modifiedAt,
	replacingBy,
	UNKNOWN_KEYS,
	valueAt,
	withAnyValue,
	withKeysScrambled,
	withNonSlugKey,
	withoutProperty,
	withUnknownProperty,
};
