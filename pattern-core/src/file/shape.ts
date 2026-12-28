import type { TLocalizedValidationError } from "typebox/error";
import { SLUG_PATTERN } from "../model/schema/common.ts";
import type { ErrorIndex, ReadIssue, SchemaNode } from "./model/file.ts";
import { dereference, entry, isObject, schemaAt, stepsOf } from "./utils.ts";
import { chosenVariant, indexErrors, isChosen, isNested } from "./variants.ts";

// Turns TypeBox's errors for a value that doesn't match the format's schema
// into issues, in the format's own words, for the variant of each union the
// value was meant to be (see variants.ts), in document order.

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

const SLUG_MESSAGE =
	'Expected a slug: lowercase letters and digits, in groups joined by "-".';

const TOO_MANY_MESSAGE =
	"The file has more problems than can be reported: it may be damaged.";

function nameOf(type: string): string {
	return TYPE_NAMES[type] ?? type;
}

/** Words joined as a list: `a`, `a and b`, `a, b and c`. */
function joined(words: readonly string[]): string {
	const last = words.at(-1) ?? "";
	if (words.length < 2) {
		return last;
	}
	return `${words.slice(0, -1).join(", ")} and ${last}`;
}

/** The values a value can be, in words. */
function choiceOf(values: readonly unknown[]): string {
	const quoted = values.map((value) => JSON.stringify(value));
	if (quoted.length === 1) {
		return quoted.join("");
	}
	return `one of ${quoted.join(", ")}`;
}

function shapeIssue(path: string, message: string): ReadIssue {
	return { rule: "format/shape", message, path };
}

/** The JSON Pointer to a key inside the value at `path`. */
function pointer(path: string, key: string): string {
	return `${path}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
}

/** The JSON Pointer to the value that holds the one at `path`. */
function parentOf(path: string): string {
	return path.slice(0, path.lastIndexOf("/"));
}

/** A union's variants, with nested unions and references flattened. */
function variantsOf(schema: SchemaNode): SchemaNode[] {
	const node = dereference(schema);
	if (node.anyOf === undefined) {
		return [node];
	}
	return node.anyOf.flatMap(variantsOf);
}

/** A schema node in words, for a list of what a union allows. */
function description(node: SchemaNode): string {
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
}

/** How many items a tuple has. */
function tupleLength(node: SchemaNode): number {
	const { items = [] } = node;
	if ("length" in items) {
		return items.length;
	}
	return 0;
}

/** The issues for a key an object doesn't allow: an unknown property, or a record key that isn't a slug. */
function additionalIssues(
	schemaPath: string,
	path: string,
	keys: readonly string[],
): ReadIssue[] {
	// Every record in the format is keyed by slugs, so a key a record doesn't
	// allow isn't a slug.
	if (schemaAt(schemaPath).patternProperties !== undefined) {
		return keys.map((key) =>
			shapeIssue(
				pointer(path, key),
				`The key ${JSON.stringify(key)} isn't a slug: use lowercase letters and digits, in groups joined by "-".`,
			),
		);
	}
	return keys.map((key) =>
		shapeIssue(
			pointer(path, key),
			`There's no property ${JSON.stringify(key)} here.`,
		),
	);
}

/** The issues for a `boolean` error: a schema of `false`, which allows nothing. */
function falseSchemaIssues(error: TLocalizedValidationError): ReadIssue[] {
	const { schemaPath, instancePath } = error;
	// A key no object allows has its issue from the object's
	// additionalProperties error.
	if (schemaPath.endsWith("/additionalProperties")) {
		return [];
	}
	if (schemaPath.endsWith("/additionalItems")) {
		return [
			shapeIssue(
				parentOf(instancePath),
				`Expected exactly ${tupleLength(schemaAt(parentOf(schemaPath)))} items.`,
			),
		];
	}
	throw new Error(`No words for a false schema at ${schemaPath}.`);
}

/** The issues one error from TypeBox gives. */
function issuesFor(
	index: ErrorIndex,
	error: TLocalizedValidationError,
): ReadIssue[] {
	const { schemaPath, instancePath: path } = error;
	switch (error.keyword) {
		case "anyOf":
			// Only a union no one variant fits has issues of its own; one with a
			// variant has that variant's.
			if (isNested(index, error) || chosenVariant(index, error) !== null) {
				return [];
			}
			return [
				shapeIssue(
					path,
					`Expected ${variantsOf(schemaAt(schemaPath)).map(description).join(", or ")}.`,
				),
			];
		case "required":
			return error.params.requiredProperties.map((key) =>
				shapeIssue(path, `Missing the property ${JSON.stringify(key)}.`),
			);
		case "additionalProperties":
			return additionalIssues(
				schemaPath,
				path,
				error.params.additionalProperties,
			);
		case "boolean":
			return falseSchemaIssues(error);
		case "minItems":
			// Only tuples have a fewest number of items, and it is their length.
			return [
				shapeIssue(path, `Expected exactly ${error.params.limit} items.`),
			];
		case "type":
			return [
				shapeIssue(
					path,
					`Expected ${[error.params.type].flat().map(nameOf).join(" or ")}.`,
				),
			];
		case "enum":
			return [
				shapeIssue(path, `Expected ${choiceOf(error.params.allowedValues)}.`),
			];
		case "const":
			return [
				shapeIssue(path, `Expected ${choiceOf([error.params.allowedValue])}.`),
			];
		case "exclusiveMinimum":
			return [
				shapeIssue(
					path,
					`Expected a number greater than ${error.params.limit}.`,
				),
			];
		case "minimum":
			return [
				shapeIssue(
					path,
					`Expected a number of at least ${error.params.limit}.`,
				),
			];
		case "pattern":
			if (error.params.pattern === SLUG_PATTERN) {
				return [shapeIssue(path, SLUG_MESSAGE)];
			}
			break;
		default:
			break;
	}
	// Every keyword the format's schema uses has its own words above.
	throw new Error(
		`No words for the schema keyword ${error.keyword} at ${schemaPath}.`,
	);
}

/** Where a JSON Pointer is in a parsed document: the key's or item's position at each depth. */
function positionOf(document: unknown, path: string): number[] {
	const positions: number[] = [];
	let value = document;
	for (const step of stepsOf(path)) {
		if (isObject(value)) {
			positions.push(Object.keys(value).indexOf(step));
		} else {
			positions.push(Number(step));
		}
		value = entry(value, step);
	}
	return positions;
}

/** Orders positions as places in a document: a value before what's in it. */
function compareOrder(
	left: readonly number[],
	right: readonly number[],
): number {
	for (const [depth, position] of left.entries()) {
		const other = right[depth];
		if (other === undefined) {
			return 1;
		}
		if (position !== other) {
			return position - other;
		}
	}
	return left.length - right.length;
}

/**
 * The issues that say why a value isn't a pattern.
 *
 * @param document - A parsed JSON value that doesn't match the format's schema.
 * @param errors - TypeBox's errors for it, in the order TypeBox gives them.
 * @returns One issue for each thing wrong with it, at its JSON Pointer, in
 * document order: an issue at an earlier place in the file comes first, and
 * one about a whole value, such as a property missing from an object, comes
 * before those inside it. Keys are in the order `JSON.parse` gives them,
 * which puts keys that are whole numbers, such as a size `"4"`, first. If the
 * cap cut off every union with an error and there is no other error, one issue
 * for the whole file says there are too many problems to report.
 */
export function shapeIssues(
	document: unknown,
	errors: readonly TLocalizedValidationError[],
): ReadIssue[] {
	const index = indexErrors(document, errors);
	const issues = new Map<string, ReadIssue>();
	for (const error of errors) {
		if (isChosen(index, error)) {
			for (const issue of issuesFor(index, error)) {
				// The same issue can come from several errors, such as one for
				// each item past a tuple's end.
				issues.set(JSON.stringify([issue.path, issue.message]), issue);
			}
		}
	}
	if (issues.size === 0) {
		return [shapeIssue("", TOO_MANY_MESSAGE)];
	}
	const positions = new Map(
		[...issues.values()].map(({ path }) => [path, positionOf(document, path)]),
	);
	return [...issues.values()].sort((left, right) =>
		compareOrder(
			positions.get(left.path) ?? [],
			positions.get(right.path) ?? [],
		),
	);
}
