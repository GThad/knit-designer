import type { TLocalizedValidationError } from "typebox/error";
import Value from "typebox/value";
import { SLUG_PATTERN } from "../model/schema/common.ts";
import { PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { ReadIssue, SchemaNode } from "./model/file.ts";
import { ANYTHING, dereference, isObject, itemSchema } from "./utils.ts";

// Finds why a value doesn't match the format's schema. A union reports only
// for the variant the value was meant to be, told by its keys, so a value
// that is nearly right gets the one issue that says what's wrong with it, not
// one for every variant it isn't.

const DEFINITIONS = PATTERN_SCHEMA.$defs;

/** How the issues name each JSON type. */
const TYPE_NAMES: Readonly<Record<string, string>> = {
	number: "a number",
	integer: "a whole number",
	string: "text",
	boolean: "true or false",
	object: "an object",
	array: "an array",
	null: "null",
};

const nameOf = (type: string): string => TYPE_NAMES[type] ?? type;

/** Words joined as a list: `a`, `a and b`, `a, b and c`. */
const joined = (words: readonly string[]): string => {
	const last = words.at(-1) ?? "";
	if (words.length < 2) {
		return last;
	}
	return `${words.slice(0, -1).join(", ")} and ${last}`;
};

/** The values a value can be, in words. */
const choiceOf = (values: readonly unknown[]): string => {
	const quoted = values.map((value) => JSON.stringify(value));
	if (quoted.length === 1) {
		return quoted.join("");
	}
	return `one of ${quoted.join(", ")}`;
};

const issue = (path: string, message: string): ReadIssue => ({
	rule: "format/shape",
	message,
	path,
});

/** The JSON Pointer to a key or index inside the value at `path`. */
const pointer = (path: string, key: string | number): string =>
	`${path}/${String(key).replaceAll("~", "~0").replaceAll("/", "~1")}`;

/** The JSON type of a parsed value, as JSON Schema names it. */
const jsonType = (value: unknown): string => {
	if (value === null) {
		return "null";
	}
	if (Array.isArray(value)) {
		return "array";
	}
	return typeof value;
};

/** A schema node in words, for a list of what a union allows. */
const description = (node: SchemaNode): string => {
	const { properties, required = [] } = node;
	if (properties !== undefined) {
		if (required.length === 0) {
			return "an object";
		}
		return `an object with ${joined(required.map((key) => JSON.stringify(key)))}`;
	}
	if (node.enum !== undefined) {
		return choiceOf(node.enum);
	}
	if (node.type !== undefined) {
		return nameOf(node.type);
	}
	return "a value";
};

/** What a validation error from TypeBox means, for people. */
const messageFor = (error: TLocalizedValidationError): string => {
	switch (error.keyword) {
		case "type":
			return `Expected ${[error.params.type].flat().map(nameOf).join(" or ")}.`;
		case "enum":
			return `Expected ${choiceOf(error.params.allowedValues)}.`;
		case "const":
			return `Expected ${choiceOf([error.params.allowedValue])}.`;
		case "exclusiveMinimum":
			return `Expected a number greater than ${error.params.limit}.`;
		case "minimum":
			return `Expected a number of at least ${error.params.limit}.`;
		case "pattern":
			if (error.params.pattern === SLUG_PATTERN) {
				return 'Expected a slug: lowercase letters and digits, in groups joined by "-".';
			}
			return error.message;
		default:
			return error.message;
	}
};

/** A union's variants, with nested unions and references flattened. */
const variantsOf = (schema: SchemaNode): SchemaNode[] => {
	const node = dereference(schema);
	if (node.anyOf === undefined) {
		return [node];
	}
	return node.anyOf.flatMap(variantsOf);
};

/** The object variants that name the most of an object's keys. */
const closestObjects = (
	value: Readonly<Record<string, unknown>>,
	variants: readonly SchemaNode[],
): SchemaNode[] => {
	let most = 0;
	let closest: SchemaNode[] = [];
	for (const variant of variants) {
		const { properties } = variant;
		if (properties !== undefined) {
			const named = Object.keys(value).filter((key) =>
				Object.hasOwn(properties, key),
			).length;
			if (named > most) {
				most = named;
				closest = [variant];
			} else if (named === most && named > 0) {
				closest.push(variant);
			}
		}
	}
	return closest;
};

/** Whether a variant that isn't an object could be meant for a value. */
const admits = (variant: SchemaNode, value: unknown): boolean => {
	if (variant.properties !== undefined) {
		return false;
	}
	if (variant.enum !== undefined) {
		return variant.enum.some(
			(allowed) => jsonType(allowed) === jsonType(value),
		);
	}
	if (variant.type === "integer") {
		return typeof value === "number";
	}
	return variant.type === undefined || variant.type === jsonType(value);
};

const checkUnion = (
	value: unknown,
	node: SchemaNode,
	path: string,
): ReadIssue[] => {
	const variants = variantsOf(node);
	let meant: SchemaNode[] = variants.filter((candidate) =>
		admits(candidate, value),
	);
	if (isObject(value)) {
		meant = closestObjects(value, variants);
	}
	const [variant] = meant;
	if (variant !== undefined && meant.length === 1) {
		return check(value, variant, path);
	}
	return [issue(path, `Expected ${variants.map(description).join(", or ")}.`)];
};

const checkObject = (
	value: unknown,
	node: SchemaNode,
	path: string,
): ReadIssue[] => {
	const { properties = {}, required = [] } = node;
	if (!isObject(value)) {
		return [issue(path, "Expected an object.")];
	}
	return [
		...required
			.filter((key) => !Object.hasOwn(value, key))
			.map((key) =>
				issue(path, `Missing the property ${JSON.stringify(key)}.`),
			),
		...Object.keys(value)
			.filter((key) => !Object.hasOwn(properties, key))
			.map((key) =>
				issue(
					pointer(path, key),
					`There's no property ${JSON.stringify(key)} here.`,
				),
			),
		...Object.entries(properties).flatMap(([key, property]) => {
			if (!Object.hasOwn(value, key)) {
				return [];
			}
			return check(value[key], property, pointer(path, key));
		}),
	];
};

const checkArray = (
	value: unknown,
	node: SchemaNode,
	path: string,
): ReadIssue[] => {
	if (!Array.isArray(value)) {
		return [issue(path, "Expected an array.")];
	}
	const { items } = node;
	// A tuple has exactly one item per position.
	if (
		items !== undefined &&
		"length" in items &&
		value.length !== items.length
	) {
		return [issue(path, `Expected exactly ${items.length} items.`)];
	}
	return value.flatMap((item: unknown, index) =>
		check(item, itemSchema(node, index), pointer(path, index)),
	);
};

const checkRecord = (
	value: unknown,
	node: SchemaNode,
	path: string,
): ReadIssue[] => {
	if (!isObject(value)) {
		return [issue(path, "Expected an object.")];
	}
	// Every record in the format is keyed by slugs, under one key pattern.
	const [[keyPattern, entry] = [SLUG_PATTERN, ANYTHING]] = Object.entries(
		node.patternProperties ?? {},
	);
	const keys = new RegExp(keyPattern, "u");
	return Object.entries(value).flatMap(([key, item]) => {
		if (!keys.test(key)) {
			return [
				issue(
					pointer(path, key),
					`The key ${JSON.stringify(key)} isn't a slug: use lowercase letters and digits, in groups joined by "-".`,
				),
			];
		}
		return check(item, entry, pointer(path, key));
	});
};

/** The issues of a value's structure: its variant, keys and items. */
const structureIssues = (
	value: unknown,
	node: SchemaNode,
	path: string,
): ReadIssue[] => {
	if (node.anyOf !== undefined) {
		return checkUnion(value, node, path);
	}
	if (node.properties !== undefined) {
		return checkObject(value, node, path);
	}
	if (node.items !== undefined) {
		return checkArray(value, node, path);
	}
	if (node.patternProperties !== undefined) {
		return checkRecord(value, node, path);
	}
	return [];
};

const check = (
	value: unknown,
	schema: SchemaNode,
	path: string,
): ReadIssue[] => {
	const node = dereference(schema);
	if (Value.Check(DEFINITIONS, node, value)) {
		return [];
	}
	const found = structureIssues(value, node, path);
	if (found.length > 0) {
		return found;
	}
	// Nothing in the structure is wrong, so the value itself is: the wrong
	// type, a value outside a list, a number out of range.
	return Value.Errors(DEFINITIONS, node, value).map((error) =>
		issue(`${path}${error.instancePath}`, messageFor(error)),
	);
};

/**
 * The issues that say why a value isn't a pattern.
 *
 * @param value - A parsed JSON value that doesn't match the format's schema.
 * @returns One issue for each thing wrong with it, at its JSON Pointer.
 */
export const shapeIssues = (value: unknown): ReadIssue[] =>
	check(value, PATTERN_SCHEMA, "");
