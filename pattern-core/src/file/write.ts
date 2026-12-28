import { PATTERN_SCHEMA } from "../model/schema/pattern.ts";
import type { Pattern } from "../model/schema/types.ts";
import type { SchemaNode, WriteOptions } from "./model/file.ts";
import { ANYTHING, dereference, isObject, itemSchema } from "./utils.ts";

const DEFAULT_INDENT = 2;

const ENCODER = new TextEncoder();

const ROOT: SchemaNode = PATTERN_SCHEMA;

/**
 * Why write stopped: in a valid pattern, every object fits a variant of its
 * union and has a schema, so an object that doesn't is a caller's bug.
 */
const NOT_A_PATTERN = "write was given a value that isn't a pattern";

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
			throw new Error(NOT_A_PATTERN);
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
		// A record, such as perSize: its keys are data, so they keep the order
		// JavaScript gives them, integer-like keys first and ascending.
		const [entry = ANYTHING] = Object.values(node.patternProperties);
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, layOut(item, entry)]),
		);
	}
	throw new Error(NOT_A_PATTERN);
}

/**
 * Writes a pattern as a pattern file: UTF-8 JSON, indented by `indent`, with
 * a final newline.
 *
 * @remarks
 * Every object's keys come in schema order, so the same pattern with the same
 * options always gives the same bytes, and a file `write` wrote reads with
 * {@link read} and writes back unchanged. A record's keys, such as perSize's
 * sizes, are data and come in JavaScript's order for an object's keys: keys
 * that look like whole numbers, such as a size `36`, first and in ascending
 * order, then the rest in the order they were added, which for a pattern
 * {@link read} returns is the file's. A negative zero is written as 0,
 * as `JSON.stringify` writes it: no count or length in a pattern tells them
 * apart.
 *
 * Takes a valid pattern, one {@link read} could return; the types can't say
 * all of what that rules out, such as `Infinity`, `NaN` or keys the format
 * doesn't have. What it does with anything else isn't specified: it may throw
 * or write a file {@link read} rejects.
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
