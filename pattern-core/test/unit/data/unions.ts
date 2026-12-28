import type { TSchema } from "typebox";
import { Value } from "typebox/value";
import { PATTERN_SCHEMA } from "../../../src/model/schema/pattern.ts";

// The variants of the format's unions, and which of them a pattern's values
// are, to check that PATTERNS generates every one: the properties over it,
// such as write's with keys out of order, only try the variants it generates.

/** The parts of a JSON Schema node that say what a value in it can be. */
interface Node {
	readonly type?: string;
	readonly $ref?: string;
	readonly anyOf?: readonly Node[];
	readonly properties?: Readonly<Record<string, Node>>;
	readonly patternProperties?: Readonly<Record<string, Node>>;
	readonly items?: Node | readonly Node[];
}

const DEFINITIONS: Readonly<Record<string, unknown>> = PATTERN_SCHEMA.$defs;

const ROOT: Node = PATTERN_SCHEMA;

/** The schema that allows anything. */
const ANYTHING: Node = {};

/** Sorts names in one order whatever the locale. */
function byName(left: string, right: string): number {
	return Number(left > right) - Number(left < right);
}

// Every keyword Node names is optional, so any object can be read as one.
function isNode(value: unknown): value is Node {
	return typeof value === "object" && value !== null;
}

/** The node a `$ref` stands for, or the node itself. */
function target(node: Node): Node {
	if (node.$ref === undefined) {
		return node;
	}
	const definition = DEFINITIONS[node.$ref];
	if (!isNode(definition)) {
		throw new Error(`The schema has no definition ${node.$ref}`);
	}
	return target(definition);
}

/**
 * A union's variants, with unions inside it flattened: a union written
 * inline in another, as an expression in a repeat's times, adds its variants.
 */
function variantsOf(node: Node): readonly Node[] {
	if (node.anyOf === undefined) {
		return [node];
	}
	return node.anyOf.flatMap(variantsOf);
}

/**
 * A variant's name: the definition it refers to, as in `perSize`, an
 * object's keys, as in `{us}`, or a value's type, as in `null`.
 */
function nameOf(variant: Node): string {
	if (variant.$ref !== undefined) {
		return variant.$ref;
	}
	if (variant.properties !== undefined) {
		return `{${Object.keys(variant.properties).join(", ")}}`;
	}
	return String(variant.type);
}

/** Every union in a schema node and the nodes inside it. */
function unionsIn(node: unknown): Node[] {
	if (!isNode(node)) {
		return [];
	}
	const inside = Object.values(node).flatMap(unionsIn);
	if (node.anyOf !== undefined) {
		return [node, ...inside];
	}
	return inside;
}

/** The names of the variants of every union in the format, sorted. */
const UNION_VARIANTS: readonly string[] = [
	...new Set(unionsIn(PATTERN_SCHEMA).flatMap(variantsOf).map(nameOf)),
].sort(byName);

/** The variants of unions that a value and the values inside it are. */
function reachedIn(value: unknown, schema: Node): string[] {
	const node = target(schema);
	if (node.anyOf !== undefined) {
		const variant = variantsOf(node).find((candidate) =>
			Value.Check(PATTERN_SCHEMA.$defs, candidate as TSchema, value),
		);
		if (variant === undefined) {
			throw new Error(`${JSON.stringify(value)} fits no variant`);
		}
		return [nameOf(variant), ...reachedIn(value, variant)];
	}
	if (Array.isArray(value)) {
		const { items = ANYTHING } = node;
		// A tuple lists one schema per position; an array has one for every item.
		return value.flatMap((item: unknown, index) => {
			if ("length" in items) {
				return reachedIn(item, items[index] ?? ANYTHING);
			}
			return reachedIn(item, items);
		});
	}
	if (typeof value === "object" && value !== null) {
		// A record, such as perSize, has one schema for every entry.
		const [entry] = Object.values(node.patternProperties ?? {});
		return Object.entries(value).flatMap(([key, item]: [string, unknown]) =>
			reachedIn(item, entry ?? node.properties?.[key] ?? ANYTHING),
		);
	}
	return [];
}

/**
 * The names of the variants of the format's unions that some value in the
 * patterns is, sorted.
 */
function unionVariantsIn(patterns: readonly unknown[]): string[] {
	return [
		...new Set(patterns.flatMap((pattern) => reachedIn(pattern, ROOT))),
	].sort(byName);
}

export { UNION_VARIANTS, unionVariantsIn };
