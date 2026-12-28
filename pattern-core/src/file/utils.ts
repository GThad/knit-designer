import { PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { SchemaNode } from "./model/file.ts";

// Every keyword SchemaNode names is optional, so any object can be read as one.
function isSchemaNode(value: unknown): value is SchemaNode {
	return isObject(value);
}

const DEFINITIONS: Readonly<Record<string, unknown>> = PATTERN_SCHEMA.$defs;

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
 * Whether a JSON value nests arrays and objects more than `maxDepth` levels
 * deep, counting the value itself as the first. Walks the value without
 * recursing, so a value of any depth can be checked.
 *
 * @param value - A value JSON.parse returned.
 * @param maxDepth - The most levels allowed.
 * @returns `true` if some array or object is deeper than `maxDepth`.
 */
export function nestsDeeperThan(value: unknown, maxDepth: number): boolean {
	const pending: [item: unknown, depth: number][] = [[value, 1]];
	for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
		const [item, depth] = next;
		if (typeof item === "object" && item !== null) {
			if (depth > maxDepth) {
				return true;
			}
			for (const child of Object.values(item)) {
				pending.push([child, depth + 1]);
			}
		}
	}
	return false;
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
