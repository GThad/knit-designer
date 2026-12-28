import { PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { SchemaNode } from "./model/file.ts";

// Every keyword SchemaNode names is optional, so any object can be read as one.
function isSchemaNode(value: unknown): value is SchemaNode {
	return isObject(value);
}

const DEFINITIONS: Readonly<Record<string, unknown>> = PATTERN_SCHEMA.$defs;

const ROOT: SchemaNode = PATTERN_SCHEMA;

/** The schema that allows anything. */
export const ANYTHING: SchemaNode = {};

/**
 * Whether a value is a plain object: an object that isn't `null` or an array.
 *
 * @param value - The value to check.
 * @returns `true` for an object other than `null` or an array.
 */
export function isObject(
	value: unknown,
): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The schema a node stands for, following `$ref`s into the format's
 * definitions.
 *
 * @param schema - A node of the format's schema.
 * @returns The node it refers to, or the node itself if it refers to none.
 */
export function dereference(schema: SchemaNode): SchemaNode {
	if (schema.$ref === undefined) {
		return schema;
	}
	const target = DEFINITIONS[schema.$ref];
	if (!isSchemaNode(target)) {
		return ANYTHING;
	}
	return dereference(target);
}

/**
 * The schema for one item of an array.
 *
 * @param node - The array's schema.
 * @param index - The item's position.
 * @returns The item's schema: the one for its position in a tuple, or the
 * one for every item of an array.
 */
export function itemSchema(node: SchemaNode, index: number): SchemaNode {
	const { items = ANYTHING } = node;
	// A tuple lists one schema per position; an array has one for every item.
	if ("length" in items) {
		return items[index] ?? ANYTHING;
	}
	return items;
}

/**
 * The decoded keys and indices of a JSON Pointer.
 *
 * @param path - A JSON Pointer, such as `/pieces/0/slug`.
 * @returns Its steps, such as `["pieces", "0", "slug"]`.
 */
export function stepsOf(path: string): string[] {
	if (path === "") {
		return [];
	}
	return path
		.slice(1)
		.split("/")
		.map((step) => step.replaceAll("~1", "/").replaceAll("~0", "~"));
}

/**
 * The value at one step into a parsed JSON value or a schema.
 *
 * @param value - The value to step into.
 * @param step - An object's key, or an array's index.
 * @returns The value there, or `undefined` if there is none.
 */
export function entry(value: unknown, step: string): unknown {
	if (Array.isArray(value)) {
		return value[Number(step)];
	}
	if (isObject(value)) {
		return value[step];
	}
	return undefined;
}

/**
 * The schema node at one of TypeBox's schema paths. The paths step through
 * `$ref`s as if they weren't there, so each step follows them first.
 *
 * @param schemaPath - A schema path from a TypeBox error, such as
 * `#/properties/formulas/items`.
 * @returns The node there, with its `$ref`s followed.
 */
export function schemaAt(schemaPath: string): SchemaNode {
	const node = stepsOf(schemaPath.slice(1)).reduce((current: unknown, step) => {
		if (isSchemaNode(current)) {
			return entry(dereference(current), step);
		}
		return entry(current, step);
	}, ROOT);
	if (!isSchemaNode(node)) {
		return ANYTHING;
	}
	return dereference(node);
}
