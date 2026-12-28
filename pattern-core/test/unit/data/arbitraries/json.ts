import { fc } from "@fast-check/vitest";

// Values JSON can represent, for property-based tests: their type, and any
// of them.

/**
 * A JavaScript value JSON can represent, as JSON.parse makes and
 * JSON.stringify writes: read-only, as a document and every value in it are.
 */
type JsonValue =
	null | boolean | number | string | readonly JsonValue[] | JsonObject;

/** An object JSON can represent. */
interface JsonObject {
	readonly [key: string]: JsonValue;
}

function isObject(value: JsonValue | undefined): value is JsonObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Any JSON value. fast-check types its objects' values as optional, though
 * it never generates `undefined`, so they are narrowed here to JSON's.
 */
const JSON_VALUES = fc.jsonValue() as fc.Arbitrary<JsonValue>;

export type { JsonValue };
export { isObject, JSON_VALUES };
