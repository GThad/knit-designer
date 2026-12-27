import { PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { Pattern } from "../model/schema/types.ts";
import type { SchemaNode, WriteOptions } from "./model/file.ts";
import { ANYTHING, dereference, isObject, itemSchema } from "./utils.ts";

const DEFAULT_INDENT = 2;

const ENCODER = new TextEncoder();

const ROOT: SchemaNode = PATTERN_SCHEMA;

/**
 * Whether an object can be an instance of an object schema, judged by its
 * keys alone: it has every required key and no key the schema doesn't name.
 * Enough to tell the variants of the format's unions apart.
 */
function fits(
	value: Readonly<Record<string, unknown>>,
	schema: SchemaNode,
): boolean {
	const { properties, required = [] } = schema;
	if (properties === undefined) {
		return false;
	}
	return (
		required.every((key) => Object.hasOwn(value, key)) &&
		Object.keys(value).every((key) => Object.hasOwn(properties, key))
	);
}

/**
 * The object schemas a union can be, with unions inside it flattened: a
 * union written inline in another, as an expression in a repeat's times, is
 * one more level of anyOf.
 */
function variants(schema: SchemaNode): SchemaNode[] {
	const node = dereference(schema);
	if (node.anyOf === undefined) {
		return [node];
	}
	return node.anyOf.flatMap(variants);
}

function layOut(value: unknown, schema: SchemaNode): unknown {
	const node = dereference(schema);
	if (Array.isArray(value)) {
		return value.map((item: unknown, index) =>
			layOut(item, itemSchema(node, index)),
		);
	}
	if (!isObject(value)) {
		return value;
	}
	if (node.anyOf !== undefined) {
		const variant = variants(node).find((candidate) => fits(value, candidate));
		if (variant === undefined) {
			return value;
		}
		return layOut(value, variant);
	}
	if (node.properties !== undefined) {
		const ordered: Record<string, unknown> = {};
		for (const [key, property] of Object.entries(node.properties)) {
			if (Object.hasOwn(value, key)) {
				ordered[key] = layOut(value[key], property);
			}
		}
		return ordered;
	}
	if (node.patternProperties !== undefined) {
		// A record, such as perSize: its keys are data, so they keep their order.
		const [entry = ANYTHING] = Object.values(node.patternProperties);
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, layOut(item, entry)]),
		);
	}
	return value;
}

/**
 * Writes a pattern as a pattern file.
 *
 * @remarks
 * Every object's keys come in schema order, so the same pattern with the same
 * options always gives the same bytes, and a file {@link read} returns writes
 * back unchanged. A negative zero is written as 0, as `JSON.stringify` writes
 * it: no count or length in a pattern tells them apart.
 *
 * @param pattern - The pattern to write.
 * @param options - How to lay out the file.
 * @returns The file's contents.
 */
export function write(
	pattern: Pattern,
	{ indent = DEFAULT_INDENT }: WriteOptions = {},
): Uint8Array {
	return ENCODER.encode(
		`${JSON.stringify(layOut(pattern, ROOT), null, indent)}\n`,
	);
}
