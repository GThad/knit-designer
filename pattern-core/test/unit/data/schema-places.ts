import Value from "typebox/value";
import { SLUG_PATTERN } from "../../../src/model/schema/common.ts";
import { PATTERN_SCHEMA } from "../../../src/model/schema/pattern.ts";
import {
	type Json,
	type JsonObject,
	pointer,
	type Step,
} from "./arbitrary-modifiers.ts";

// The values in a pattern, each with the part of the format's schema it
// matches, found by walking PATTERN_SCHEMA alongside the pattern, for the
// changes in shape-changes.ts to find where each applies. A value in a union
// is walked with the one variant it matches: a pattern matches the schema, so
// it matches exactly one, and the walk never has to choose a variant as read
// does.

/** A node of the format's JSON Schema: the keywords the walk reads. */
interface Schema {
	readonly $ref?: string;
	readonly type?: string;
	readonly enum?: readonly Json[];
	readonly const?: Json;
	readonly pattern?: string;
	readonly exclusiveMinimum?: number;
	readonly minimum?: number;
	readonly properties?: Readonly<Record<string, Schema>>;
	readonly patternProperties?: Readonly<Record<string, Schema>>;
	readonly items?: Schema | readonly Schema[];
	readonly anyOf?: readonly Schema[];
}

/** A union a value is in. */
interface Union {
	/** The union, as the schema has it. */
	readonly schema: Schema;
	/** Its variants, with nested unions flattened and `$ref`s followed. */
	readonly variants: readonly Schema[];
}

/** A value in a pattern, with the schema it matches. */
interface Place {
	/** The keys and indices to the value from the top. */
	readonly steps: readonly Step[];
	/** The JSON Pointer to the value. */
	readonly path: string;
	readonly value: Json;
	/** The schema the value matches: for a value in a union, its variant. */
	readonly schema: Schema;
	/** The union the value is in, if it is in one. */
	readonly union: Union | undefined;
}

// Every keyword Schema names is optional, so any object can be read as one.
function isSchema(value: unknown): value is Schema {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

const DEFINITIONS: Readonly<Record<string, unknown>> = PATTERN_SCHEMA.$defs;

const ROOT: Schema = PATTERN_SCHEMA;

/** Whether a JSON value is an object. */
function isObject(value: Json): value is JsonObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The schema a node stands for, following `$ref`s. */
function dereference(schema: Schema): Schema {
	if (schema.$ref === undefined) {
		return schema;
	}
	const target = DEFINITIONS[schema.$ref];
	if (!isSchema(target)) {
		throw new Error(`The schema has no definition ${schema.$ref}.`);
	}
	return dereference(target);
}

/** A union's variants, with nested unions flattened and `$ref`s followed. */
function variantsOf(schema: Schema): Schema[] {
	const node = dereference(schema);
	if (node.anyOf === undefined) {
		return [node];
	}
	return node.anyOf.flatMap(variantsOf);
}

/** The one variant of a union a value in a pattern matches. */
function matchOf(union: Union, value: Json, path: string): Schema {
	const matches = union.variants.filter((variant) =>
		Value.Check(PATTERN_SCHEMA.$defs, variant, value),
	);
	const [only] = matches;
	if (only === undefined || matches.length > 1) {
		throw new Error(
			`The value at "${path}" matches ${matches.length} variants of its union, not one.`,
		);
	}
	return only;
}

/** The schema of the entry under `step` in a value of schema `node`. */
function entrySchema(node: Schema, step: Step): Schema {
	const { items, properties = {}, patternProperties = {} } = node;
	if (typeof step === "number") {
		if (items !== undefined && "length" in items) {
			return items[step] ?? {};
		}
		return items ?? {};
	}
	if (Object.hasOwn(properties, step)) {
		return properties[step] ?? {};
	}
	// Every record in the format has one key pattern.
	const [entry = {}] = Object.values(patternProperties);
	return entry;
}

/** The entries of an object or an array, as steps and values. */
function entriesOf(value: Json): [Step, Json][] {
	if (Array.isArray(value)) {
		return value.map((item: Json, index) => [index, item]);
	}
	if (isObject(value)) {
		return Object.entries(value);
	}
	return [];
}

/**
 * Every value in a pattern, the pattern itself first and the rest in
 * document order, each with the schema it matches.
 */
function placesIn(
	value: Json,
	schema: Schema = ROOT,
	steps: readonly Step[] = [],
	path = "",
): Place[] {
	let node = dereference(schema);
	let union: Union | undefined;
	if (node.anyOf !== undefined) {
		union = { schema: node, variants: variantsOf(node) };
		node = matchOf(union, value, path);
	}
	const here: Place = { steps, path, value, schema: node, union };
	return [
		here,
		...entriesOf(value).flatMap(([step, item]) =>
			placesIn(
				item,
				entrySchema(node, step),
				[...steps, step],
				pointer(path, step),
			),
		),
	];
}

/** The JSON type of a value, as JSON Schema names it. */
function jsonTypeOf(value: Json): string {
	if (value === null) {
		return "null";
	}
	if (Array.isArray(value)) {
		return "array";
	}
	return typeof value;
}

/** Whether a value could be meant for a JSON Schema type: a fraction for an integer too. */
function suitsType(value: Json, type: string | undefined): boolean {
	if (type === "integer") {
		return typeof value === "number";
	}
	return jsonTypeOf(value) === type;
}

/**
 * Whether a pattern has a place `isPlace` picks, which a change at such a
 * place needs: a pattern has operations, say, only with rows that have them.
 *
 * @param isPlace - Which places count.
 */
function hasPlaces(isPlace: (place: Place) => boolean) {
	return (document: Json): boolean => placesIn(document).some(isPlace);
}

/**
 * A place of a value of a JSON type, outside a union, other than the
 * pattern itself, its version and a value that must be one value, which
 * have issues of their own.
 */
function isTyped(place: Place): boolean {
	return (
		place.schema.type !== undefined &&
		place.schema.const === undefined &&
		place.union === undefined &&
		place.path !== ""
	);
}

/** A place of a value from a list of values. */
function isEnumerated(place: Place): boolean {
	return place.schema.enum !== undefined;
}

/** A place of one value, other than the version, which has its own rule. */
function isConstant(place: Place): boolean {
	return place.schema.const !== undefined && place.path !== "/version";
}

/** A place of a number with a lower bound. */
function isBounded(place: Place): boolean {
	return (
		place.schema.exclusiveMinimum !== undefined ||
		place.schema.minimum !== undefined
	);
}

/** A place of a slug, or of a reference to one. */
function isSlug(place: Place): boolean {
	return place.schema.pattern === SLUG_PATTERN;
}

/** A place of a tuple. */
function isTuple(place: Place): boolean {
	const { items } = place.schema;
	return items !== undefined && "length" in items;
}

/** A place of a value in a union with object variants. */
function isInObjectUnion(place: Place): boolean {
	return (
		place.union?.variants.some((variant) => variant.properties !== undefined) ??
		false
	);
}

/** The keys that more than one of a union's variants name. */
function sharedKeys(union: Union): string[] {
	const keys = union.variants.flatMap((variant) =>
		Object.keys(variant.properties ?? {}),
	);
	return [...new Set(keys.filter((key, index) => keys.indexOf(key) !== index))];
}

/** A place of a value in a union whose variants share a key. */
function isInSharingUnion(place: Place): boolean {
	return place.union !== undefined && sharedKeys(place.union).length > 0;
}

/** A place of a value in a union. */
function isInUnion(place: Place): boolean {
	return place.union !== undefined;
}

export type { Place, Schema, Union };
export {
	hasPlaces,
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
	placesIn,
	sharedKeys,
	suitsType,
};
