import type { TSchema } from "typebox";
import { Value } from "typebox/value";
import { PATTERN_SCHEMA } from "../../../src/model/schema/pattern.ts";

// The variants of the format's unions, and which of them some value in a set
// of patterns is, to check that PATTERNS generates every one: the properties
// over it, such as write's with keys out of order, only try the variants it
// generates.

/** The parts of a JSON Schema node that name a union's variants. */
interface Node {
	readonly type?: string;
	readonly $ref?: string;
	readonly anyOf?: readonly Node[];
	readonly properties?: Readonly<Record<string, Node>>;
}

// Every keyword Node names is optional, so any object can be read as one.
function isNode(value: unknown): value is Node {
	return typeof value === "object" && value !== null;
}

/**
 * The variants of every union in a schema node and the nodes inside it, with
 * a union written inline in another, as an expression in a repeat's times,
 * flattened into it.
 */
function variantsIn(node: unknown): Node[] {
	if (!isNode(node)) {
		return [];
	}
	if (node.anyOf !== undefined) {
		return node.anyOf.flatMap((variant) => {
			if (variant.anyOf !== undefined) {
				return variantsIn(variant);
			}
			return [variant, ...variantsIn(variant)];
		});
	}
	return Object.values(node).flatMap(variantsIn);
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

/** Every variant of every union in the format, by name. */
const VARIANTS: ReadonlyMap<string, Node> = new Map(
	variantsIn(PATTERN_SCHEMA).map((variant) => [nameOf(variant), variant]),
);

/** Sorts names in one order whatever the locale. */
function byName(left: string, right: string): number {
	return Number(left > right) - Number(left < right);
}

/** A JSON value and every value inside it. */
function valuesIn(value: unknown): unknown[] {
	if (typeof value !== "object" || value === null) {
		return [value];
	}
	return [value, ...Object.values(value).flatMap(valuesIn)];
}

/** The names of the variants of every union in the format, sorted. */
const UNION_VARIANTS: readonly string[] = [...VARIANTS.keys()].sort(byName);

/**
 * The names of the variants that some value in the patterns is, wherever it
 * is, sorted.
 */
function unionVariantsIn(patterns: readonly unknown[]): string[] {
	const values = patterns.flatMap(valuesIn);
	return [...VARIANTS]
		.filter(([, variant]) =>
			values.some((value) =>
				Value.Check(PATTERN_SCHEMA.$defs, variant as TSchema, value),
			),
		)
		.map(([name]) => name)
		.sort(byName);
}

export { UNION_VARIANTS, unionVariantsIn };
