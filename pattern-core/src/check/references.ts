import type {
	Count,
	Expression,
	Operation,
	OperationTimes,
	Pattern,
	RowEntry,
	RowTimes,
} from "../file/model/schema/types.ts";
import type { Reference, ReferredKind } from "./model/references.ts";
import { operationsIn, rowEntriesIn } from "./utils.ts";

// Each reference leads to something the pattern defines: the formulas,
// measurements and gauges expressions refer to, the sizes a perSize has
// entries for, and the measurements each size gives.

/**
 * The references in `expression`, those in other expressions inside it
 * included.
 */
function referencesIn(expression: Expression): Reference[] {
	if (typeof expression === "number") {
		return [];
	}
	switch (expression.type) {
		case "perSize":
			return [
				{ kind: "perSize", sizes: Object.keys(expression.values) },
				...Object.values(expression.values).flatMap(referencesIn),
			];
		case "formula":
		case "measurement":
		case "gauge":
			return [{ kind: expression.type, slug: expression.slug }];
		case "round":
			return referencesIn(expression.expression);
		case "add":
		case "subtract":
		case "multiply":
		case "divide":
			return expression.terms.flatMap(referencesIn);
		default:
			return expression satisfies never;
	}
}

/**
 * The count in a repeat's `times` or a hold's `stitches`: the count itself,
 * or the count in its stop condition.
 */
function countInTimes(times: OperationTimes | RowTimes): Count {
	if (typeof times === "number") {
		return times;
	}
	switch (times.type) {
		case "untilRemaining":
		case "untilStitches":
			return times.stitches;
		case "untilMarker":
			return times.before;
		case "perSize":
		case "add":
		case "subtract":
		case "multiply":
		case "round":
			return times;
		default:
			return times satisfies never;
	}
}

/** The counts in `operations`, those in repeats included. */
function countsInOperations(operations: readonly Operation[]): Count[] {
	return operationsIn(operations).flatMap((operation) => {
		switch (operation.type) {
			case "repeat":
				return [countInTimes(operation.times)];
			case "hold":
			case "pickUp":
				return [countInTimes(operation.stitches)];
			case "work":
			case "pm":
			case "sm":
			case "rm":
			case "clip":
			case "resume":
			case "catch":
				return [];
			default:
				return operation satisfies never;
		}
	});
}

/** The counts in the rows of `entries`. */
function countsInRows(entries: readonly RowEntry[]): Count[] {
	return rowEntriesIn(entries).flatMap((entry) => {
		switch (entry.type) {
			case "repeat":
				return [countInTimes(entry.times)];
			case "row":
				return countsInOperations(entry.operations);
			case "cut":
				return [];
			default:
				return entry satisfies never;
		}
	});
}

/**
 * Every expression in a pattern that isn't inside another: its formulas',
 * and the counts in its pieces.
 */
function expressionsIn(pattern: Pattern): Expression[] {
	return [
		...pattern.formulas.map(({ expression }) => expression),
		...pattern.pieces.flatMap((piece) =>
			piece.segments.flatMap((segment) => countsInRows(segment.rows)),
		),
	];
}

/**
 * Whether a pattern's formulas refer to each other in a loop: a formula
 * that refers back to itself, directly or through others. A reference to a
 * formula the pattern doesn't define is no part of a loop.
 */
function hasLoopOfFormulas(pattern: Pattern): boolean {
	const referred = new Map(
		pattern.formulas.map(({ slug, expression }) => [
			slug,
			referencesIn(expression).flatMap((reference) => {
				if (reference.kind !== "formula") {
					return [];
				}
				return [reference.slug];
			}),
		]),
	);
	// The formulas being followed, which a formula can't refer back to.
	const following = new Set<string>();
	const followed = new Set<string>();

	/** Whether following `slug`'s references, depth first, comes back round. */
	function loops(slug: string): boolean {
		following.add(slug);
		for (const other of referred.get(slug) ?? []) {
			if (following.has(other)) {
				return true;
			}
			if (!followed.has(other) && referred.has(other) && loops(other)) {
				return true;
			}
		}
		following.delete(slug);
		followed.add(slug);
		return false;
	}

	return pattern.formulas.some(
		({ slug }) => !followed.has(slug) && loops(slug),
	);
}

/**
 * Whether a record's keys, `slugs`, are exactly those in `defined`: a
 * record's keys are each its own, and so are a pattern's slugs.
 */
function isExactly(
	slugs: readonly string[],
	defined: ReadonlySet<string>,
): boolean {
	return (
		slugs.length === defined.size && slugs.every((slug) => defined.has(slug))
	);
}

/**
 * Whether a reference in a pattern leads nowhere: an expression refers to a
 * formula, measurement or gauge the pattern doesn't define, or to a formula
 * that refers back to itself; a perSize doesn't have an entry for exactly
 * each of the pattern's sizes; or a size doesn't give exactly the
 * measurements the pattern defines.
 *
 * @remarks
 * Every slug in the pattern's scope must be its own, so that each
 * reference can mean only one definition.
 */
export function hasBrokenReference(pattern: Pattern): boolean {
	const defined: { readonly [Kind in ReferredKind]: ReadonlySet<string> } = {
		formula: new Set(pattern.formulas.map(({ slug }) => slug)),
		measurement: new Set(pattern.measurements.map(({ slug }) => slug)),
		gauge: new Set(pattern.gauges.map(({ slug }) => slug)),
	};
	const sizes = new Set(pattern.sizes.map(({ slug }) => slug));

	function isBroken(reference: Reference): boolean {
		if (reference.kind === "perSize") {
			return !isExactly(reference.sizes, sizes);
		}
		return !defined[reference.kind].has(reference.slug);
	}

	return (
		pattern.sizes.some(
			({ measurements }) =>
				!isExactly(Object.keys(measurements), defined.measurement),
		) ||
		expressionsIn(pattern).some((expression) =>
			referencesIn(expression).some(isBroken),
		) ||
		hasLoopOfFormulas(pattern)
	);
}
