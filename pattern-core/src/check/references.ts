import type {
	Count,
	Expression,
	OperationTimes,
	Pattern,
	RowEntry,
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
	if ("perSize" in expression) {
		const entries = Object.values(expression.perSize);
		return [
			{ kind: "perSize", sizes: Object.keys(expression.perSize) },
			...entries.flatMap(referencesIn),
		];
	}
	if ("formula" in expression) {
		return [{ kind: "formula", slug: expression.formula }];
	}
	if ("measurement" in expression) {
		return [{ kind: "measurement", slug: expression.measurement }];
	}
	if ("gauge" in expression) {
		return [{ kind: "gauge", slug: expression.gauge }];
	}
	if ("round" in expression) {
		return referencesIn(expression.round);
	}
	if ("add" in expression) {
		return expression.add.flatMap(referencesIn);
	}
	if ("subtract" in expression) {
		return expression.subtract.flatMap(referencesIn);
	}
	if ("multiply" in expression) {
		return expression.multiply.flatMap(referencesIn);
	}
	return expression.divide.flatMap(referencesIn);
}

/**
 * The count in a repeat's `times` or a hold's `stitches`: the count itself,
 * or the count in its stop condition.
 */
function countInTimes(
	times: OperationTimes | Extract<RowEntry, { repeat: unknown }>["times"],
): Count {
	if (typeof times === "object" && "untilRemaining" in times) {
		return times.untilRemaining;
	}
	if (typeof times === "object" && "untilMarker" in times) {
		return times.before;
	}
	if (typeof times === "object" && "untilStitches" in times) {
		return times.untilStitches;
	}
	return times;
}

/** The counts in the rows of `entries`. */
function countsInRows(entries: readonly RowEntry[]): Count[] {
	return rowEntriesIn(entries).flatMap((entry) => {
		if ("repeat" in entry) {
			return [countInTimes(entry.times)];
		}
		if (!("operations" in entry)) {
			return [];
		}
		return operationsIn(entry.operations).flatMap((operation) => {
			if ("repeat" in operation) {
				return [countInTimes(operation.times)];
			}
			if ("hold" in operation || "pickUp" in operation) {
				return [countInTimes(operation.stitches)];
			}
			return [];
		});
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
