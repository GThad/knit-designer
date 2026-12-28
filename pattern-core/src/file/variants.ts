import type { TLocalizedValidationError } from "typebox/error";
import type { ErrorIndex, ErrorPlace } from "./model/file.ts";
import { entry, isObject, schemaAt, stepsOf } from "./utils.ts";

// Works out, from TypeBox's errors, which variant of each union a value was
// meant to be. TypeBox reports why every variant of a union failed; only the
// variant the value was meant to be, told by its keys, has issues reported.
//
// TypeBox adds a failed union's variants' errors first, in variant order, and
// the union's own `anyOf` error last, and stops adding errors at its cap. So
// a union's `anyOf` error is there only if all its variants' errors are, and
// an error inside a union without one is left out: the cap cut it off.

/** A step into a union's variant in a schema path: `/anyOf/<n>`. */
const VARIANT_STEP = /\/anyOf\/\d+/gu;

/** A schema path that ends in a union's variant. */
const VARIANT_END = /\/anyOf\/\d+$/u;

/** Whether a path is `outer` or inside it, for schema paths and JSON Pointers alike. */
function isWithin(path: string, outer: string): boolean {
	return path === outer || path.startsWith(`${outer}/`);
}

function placeKey({ schemaPath, instancePath }: ErrorPlace): string {
	return JSON.stringify([schemaPath, instancePath]);
}

/** The value at a JSON Pointer into a parsed JSON value. */
function valueAt(value: unknown, path: string): unknown {
	return stepsOf(path).reduce(entry, value);
}

function isUnion(
	index: ErrorIndex,
	{ schemaPath, instancePath }: ErrorPlace,
): boolean {
	return index.unions.get(schemaPath)?.includes(instancePath) ?? false;
}

/**
 * The unions an error is inside, outermost first, or undefined if the cap
 * cut one of them off. A union's own `anyOf` error isn't inside it.
 */
function unionsAround(
	index: ErrorIndex,
	error: TLocalizedValidationError,
): ErrorPlace[] | undefined {
	const around: ErrorPlace[] = [];
	for (const match of error.schemaPath.matchAll(VARIANT_STEP)) {
		const schemaPath = error.schemaPath.slice(0, match.index);
		const instancePath = index.unions
			.get(schemaPath)
			?.find((path) => isWithin(error.instancePath, path));
		if (instancePath === undefined) {
			return undefined;
		}
		around.push({ schemaPath, instancePath });
	}
	return around;
}

/** A union's variants, with nested unions flattened, as schema paths. */
function variantPaths(index: ErrorIndex, union: ErrorPlace): string[] {
	const { anyOf = [] } = schemaAt(union.schemaPath);
	return anyOf.flatMap((_, position) => {
		const variant = {
			schemaPath: `${union.schemaPath}/anyOf/${position}`,
			instancePath: union.instancePath,
		};
		if (isUnion(index, variant)) {
			return variantPaths(index, variant);
		}
		return [variant.schemaPath];
	});
}

/** How many of an object's keys a variant names: those it doesn't call additional. */
function keysNamed(
	index: ErrorIndex,
	variant: ErrorPlace,
	value: Readonly<Record<string, unknown>>,
): number {
	let named = Object.keys(value).length;
	for (const error of index.errorsAt.get(placeKey(variant)) ?? []) {
		if (error.keyword === "additionalProperties") {
			named -= error.params.additionalProperties.length;
		}
	}
	return named;
}

/**
 * Looks TypeBox's errors for a document up by place.
 *
 * @param document - The parsed JSON value the errors are for.
 * @param errors - TypeBox's errors for it.
 * @returns The errors, by place.
 */
export function indexErrors(
	document: unknown,
	errors: readonly TLocalizedValidationError[],
): ErrorIndex {
	const errorsAt = new Map<string, TLocalizedValidationError[]>();
	const unions = new Map<string, string[]>();
	for (const error of errors) {
		const key = placeKey(error);
		errorsAt.set(key, [...(errorsAt.get(key) ?? []), error]);
		if (error.keyword === "anyOf") {
			unions.set(error.schemaPath, [
				...(unions.get(error.schemaPath) ?? []),
				error.instancePath,
			]);
		}
	}
	return { document, errorsAt, unions, chosen: new Map() };
}

/**
 * Whether a union is itself a variant of a union at the same place in the
 * value, as an expression is of the times a repeat runs. Its variants are
 * chosen among that outer union's.
 *
 * @param index - The document's errors.
 * @param union - Where the union's `anyOf` error is.
 * @returns `true` if the union is a variant of another at the same place.
 */
export function isNested(index: ErrorIndex, union: ErrorPlace): boolean {
	return (
		VARIANT_END.test(union.schemaPath) &&
		isUnion(index, {
			schemaPath: union.schemaPath.replace(VARIANT_END, ""),
			instancePath: union.instancePath,
		})
	);
}

/**
 * The variant a union's value was meant to be. An object was meant to be the
 * object variant that names most of its keys; any other value, the one
 * variant of its type.
 *
 * @param index - The document's errors.
 * @param union - Where the union's `anyOf` error is.
 * @returns The variant's schema path, or null if no one variant fits.
 */
export function chosenVariant(
	index: ErrorIndex,
	union: ErrorPlace,
): string | null {
	// Asked once for every error inside the union, so worked out only once.
	const key = placeKey(union);
	const known = index.chosen.get(key);
	if (known !== undefined) {
		return known;
	}
	const value = valueAt(index.document, union.instancePath);
	let fitting = variantPaths(index, union)
		.map((schemaPath) => ({ schemaPath, instancePath: union.instancePath }))
		.filter((variant) =>
			(index.errorsAt.get(placeKey(variant)) ?? []).every(
				({ keyword }) => keyword !== "type",
			),
		);
	if (isObject(value)) {
		const most = Math.max(
			...fitting.map((variant) => keysNamed(index, variant, value)),
		);
		// A variant that names none of the keys isn't one the value was meant
		// to be, even when no other names more.
		fitting = fitting.filter(
			(variant) => most > 0 && keysNamed(index, variant, value) === most,
		);
	}
	const [only] = fitting;
	let chosen: string | null = null;
	if (only !== undefined && fitting.length === 1) {
		chosen = only.schemaPath;
	}
	index.chosen.set(key, chosen);
	return chosen;
}

/**
 * Whether an error is in the chosen variant of every union it is inside,
 * with none of them cut off.
 *
 * @param index - The document's errors.
 * @param error - One of them.
 * @returns `true` if the error says something about the value as it was meant.
 */
export function isChosen(
	index: ErrorIndex,
	error: TLocalizedValidationError,
): boolean {
	const around = unionsAround(index, error);
	if (around === undefined) {
		return false;
	}
	return around
		.filter((union) => !isNested(index, union))
		.every((union) => {
			const variant = chosenVariant(index, union);
			return variant !== null && isWithin(error.schemaPath, variant);
		});
}
