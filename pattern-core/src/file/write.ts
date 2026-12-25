import { PatternSchema } from "../model/schema/pattern.ts";
import type { Pattern } from "../model/schema/types.ts";
import type { SchemaNode, WriteOptions } from "./model/file.ts";

const DEFAULT_INDENT = 2;

const encoder = new TextEncoder();

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

// Every keyword SchemaNode names is optional, so any object can be read as one.
const isSchemaNode = (value: unknown): value is SchemaNode => isObject(value);

const root: SchemaNode = PatternSchema;
const definitions: Readonly<Record<string, unknown>> = PatternSchema.$defs;
const anything: SchemaNode = {};

const resolve = (schema: SchemaNode): SchemaNode => {
	if (schema.$ref === undefined) {
		return schema;
	}
	const target = definitions[schema.$ref];
	if (!isSchemaNode(target)) {
		return anything;
	}
	return resolve(target);
};

/**
 * Whether an object can be an instance of an object schema, judged by its
 * keys alone: it has every required key and no key the schema doesn't name.
 * Enough to tell the variants of the format's unions apart.
 */
const fits = (
	value: Readonly<Record<string, unknown>>,
	schema: SchemaNode,
): boolean => {
	const { properties, required = [] } = schema;
	if (properties === undefined) {
		return false;
	}
	return (
		required.every((key) => key in value) &&
		Object.keys(value).every((key) => key in properties)
	);
};

const itemSchema = (node: SchemaNode, index: number): SchemaNode => {
	const { items = anything } = node;
	// A tuple lists one schema per position; an array has one for every item.
	if ("length" in items) {
		return items[index] ?? anything;
	}
	return items;
};

const layOut = (value: unknown, schema: SchemaNode): unknown => {
	const node = resolve(schema);
	if (Array.isArray(value)) {
		return value.map((item: unknown, index) =>
			layOut(item, itemSchema(node, index)),
		);
	}
	if (!isObject(value)) {
		return value;
	}
	if (node.anyOf !== undefined) {
		const variant = node.anyOf
			.map(resolve)
			.find((candidate) => fits(value, candidate));
		if (variant === undefined) {
			return value;
		}
		return layOut(value, variant);
	}
	if (node.properties !== undefined) {
		const ordered: Record<string, unknown> = {};
		for (const [key, property] of Object.entries(node.properties)) {
			if (key in value) {
				ordered[key] = layOut(value[key], property);
			}
		}
		return ordered;
	}
	if (node.patternProperties !== undefined) {
		// A record, such as per_size: its keys are data, so they keep their order.
		const [entry = anything] = Object.values(node.patternProperties);
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, layOut(item, entry)]),
		);
	}
	return value;
};

/**
 * Writes a pattern as a pattern file.
 *
 * @remarks
 * Storing the bytes is the caller's job. Every object's keys come in schema
 * order, so the same pattern with the same options always gives the same
 * bytes, and a file {@link read} returns writes back unchanged.
 *
 * @param pattern - The pattern to write.
 * @param options - How to lay out the file.
 * @returns The file's contents.
 */
export const write = (
	pattern: Pattern,
	{ indent = DEFAULT_INDENT }: WriteOptions = {},
): Uint8Array =>
	encoder.encode(`${JSON.stringify(layOut(pattern, root), null, indent)}\n`);
