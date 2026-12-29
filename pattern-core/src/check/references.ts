import type {
	Count,
	Expression,
	OperationTimes,
	Pattern,
	RowEntry,
} from "../model/schema/types.ts";
import type { CheckIssue } from "./model/check.ts";
import type { Located } from "./model/located.ts";
import { operationsIn, rowEntriesIn } from "./utils.ts";

// Each reference leads to something the pattern defines: the formulas,
// measurements and gauges expressions refer to, the sizes a perSize has
// entries for, and the measurements each size gives.

/** The kinds of definition an expression refers to by slug. */
type ReferredKind = "formula" | "measurement" | "gauge";

/** A reference in an expression, and where it is, as a JSON Pointer. */
type Reference =
	| {
			readonly kind: ReferredKind;
			readonly slug: string;
			/** Where the slug is. */
			readonly path: string;
	  }
	| {
			readonly kind: "perSize";
			/** The sizes it has entries for, in order. */
			readonly sizes: readonly string[];
			/** Where its entries are. */
			readonly path: string;
	  };

/**
 * The references in `expression`, at `path`, in document order, those in
 * other expressions inside it included.
 */
function referencesIn(expression: Expression, path: string): Reference[] {
	if (typeof expression === "number") {
		return [];
	}
	if ("perSize" in expression) {
		const at = `${path}/perSize`;
		const sizes = Object.keys(expression.perSize);
		return [
			{ kind: "perSize", sizes, path: at },
			...sizes.flatMap((size) =>
				// The key is one of the record's own.
				referencesIn(expression.perSize[size] as Expression, `${at}/${size}`),
			),
		];
	}
	if ("formula" in expression) {
		return [
			{ kind: "formula", slug: expression.formula, path: `${path}/formula` },
		];
	}
	if ("measurement" in expression) {
		return [
			{
				kind: "measurement",
				slug: expression.measurement,
				path: `${path}/measurement`,
			},
		];
	}
	if ("gauge" in expression) {
		return [{ kind: "gauge", slug: expression.gauge, path: `${path}/gauge` }];
	}
	if ("round" in expression) {
		return referencesIn(expression.round, `${path}/round`);
	}
	if ("add" in expression) {
		return termsIn(expression.add, `${path}/add`);
	}
	if ("subtract" in expression) {
		return termsIn(expression.subtract, `${path}/subtract`);
	}
	if ("multiply" in expression) {
		return termsIn(expression.multiply, `${path}/multiply`);
	}
	return termsIn(expression.divide, `${path}/divide`);
}

/** The references in an arithmetic expression's two terms, at `path`. */
function termsIn(
	terms: readonly [Expression, Expression],
	path: string,
): Reference[] {
	return terms.flatMap((term, index) => referencesIn(term, `${path}/${index}`));
}

/**
 * The counts in a repeat's `times` or a hold's `stitches`, at `path`: the
 * count itself, or the count in its stop condition.
 */
function countsInTimes(
	times: OperationTimes | Extract<RowEntry, { repeat: unknown }>["times"],
	path: string,
): Located<Count>[] {
	if (typeof times === "object" && "untilRemaining" in times) {
		return [{ value: times.untilRemaining, path: `${path}/untilRemaining` }];
	}
	if (typeof times === "object" && "untilMarker" in times) {
		return [{ value: times.before, path: `${path}/before` }];
	}
	if (typeof times === "object" && "untilStitches" in times) {
		return [{ value: times.untilStitches, path: `${path}/untilStitches` }];
	}
	return [{ value: times, path }];
}

/** The counts in the rows of `entries`, at `path`, in document order. */
function countsInRows(
	entries: readonly RowEntry[],
	path: string,
): Located<Count>[] {
	return rowEntriesIn(entries, path).flatMap(({ value: entry, path: at }) => {
		if ("repeat" in entry) {
			return countsInTimes(entry.times, `${at}/times`);
		}
		if (!("operations" in entry)) {
			return [];
		}
		return operationsIn(entry.operations, `${at}/operations`).flatMap(
			({ value: operation, path: operationAt }) => {
				if ("repeat" in operation) {
					return countsInTimes(operation.times, `${operationAt}/times`);
				}
				if ("hold" in operation || "pickUp" in operation) {
					return countsInTimes(operation.stitches, `${operationAt}/stitches`);
				}
				return [];
			},
		);
	});
}

/**
 * Every expression in a pattern that isn't inside another, in document
 * order: its formulas', then the counts in its pieces.
 */
function expressionsIn(pattern: Pattern): Located<Expression>[] {
	return [
		...pattern.formulas.map(({ expression }, index) => ({
			value: expression,
			path: `/formulas/${index}/expression`,
		})),
		...pattern.pieces.flatMap((piece, index) =>
			piece.segments.flatMap((segment, segmentIndex) =>
				countsInRows(
					segment.rows,
					`/pieces/${index}/segments/${segmentIndex}/rows`,
				),
			),
		),
	];
}

/**
 * Where the references that close a loop of formulas are: those to a formula
 * that the formula they're in already depends on.
 *
 * @remarks
 * Formulas are followed in order, depth first, so each loop is closed at
 * the reference that reaches back to the first formula of it that is
 * followed. A reference to a formula the pattern doesn't define is no part
 * of a loop.
 */
function loopsIn(pattern: Pattern): Set<string> {
	const referred = new Map(
		pattern.formulas.map(({ slug, expression }, index) => [
			slug,
			referencesIn(expression, `/formulas/${index}/expression`).flatMap(
				(reference) => {
					if (reference.kind !== "formula") {
						return [];
					}
					return [reference];
				},
			),
		]),
	);
	// The formulas being followed, which a formula can't refer back to.
	const following = new Set<string>();
	const followed = new Set<string>();
	const closing = new Set<string>();

	function follow(slug: string): void {
		following.add(slug);
		for (const reference of referred.get(slug) ?? []) {
			if (following.has(reference.slug)) {
				closing.add(reference.path);
			} else if (
				!followed.has(reference.slug) &&
				referred.has(reference.slug)
			) {
				follow(reference.slug);
			}
		}
		following.delete(slug);
		followed.add(slug);
	}

	for (const { slug } of pattern.formulas) {
		if (!followed.has(slug)) {
			follow(slug);
		}
	}
	return closing;
}

/** The issues with the measurements a pattern's sizes give, in order. */
function measurementIssuesIn(
	pattern: Pattern,
	measurements: ReadonlySet<string>,
): CheckIssue[] {
	return pattern.sizes.flatMap(
		({ measurements: given }, index): CheckIssue[] => {
			const at = `/sizes/${index}/measurements`;
			const slugs = Object.keys(given);
			return [
				...pattern.measurements.flatMap(({ slug }): CheckIssue[] => {
					if (Object.hasOwn(given, slug)) {
						return [];
					}
					return [
						{
							rule: "measurements/missing",
							message: `This size doesn't give the measurement "${slug}".`,
							path: at,
						},
					];
				}),
				...slugs.flatMap((slug): CheckIssue[] => {
					if (measurements.has(slug)) {
						return [];
					}
					return [
						{
							rule: "measurements/undefined",
							message: `The pattern defines no measurement "${slug}".`,
							path: `${at}/${slug}`,
						},
					];
				}),
			];
		},
	);
}

/**
 * The issues with a pattern's references, in document order: each
 * reference that doesn't lead to something the pattern defines, or that
 * closes a loop of formulas, and each entry a size or perSize lacks or
 * has for nothing the pattern defines.
 *
 * @remarks
 * Every slug in the pattern's scope must be its own, so that each
 * reference can mean only one definition.
 */
export function referenceIssuesIn(pattern: Pattern): CheckIssue[] {
	const defined: { readonly [Kind in ReferredKind]: ReadonlySet<string> } = {
		formula: new Set(pattern.formulas.map(({ slug }) => slug)),
		measurement: new Set(pattern.measurements.map(({ slug }) => slug)),
		gauge: new Set(pattern.gauges.map(({ slug }) => slug)),
	};
	const sizes = pattern.sizes.map(({ slug }) => slug);
	const sized = new Set(sizes);
	const closing = loopsIn(pattern);

	function issuesWith(reference: Reference): CheckIssue[] {
		if (reference.kind === "perSize") {
			const entries = new Set(reference.sizes);
			return [
				...sizes.flatMap((size): CheckIssue[] => {
					if (entries.has(size)) {
						return [];
					}
					return [
						{
							rule: "perSize/missing",
							message: `This perSize has no entry for the size "${size}".`,
							path: reference.path,
						},
					];
				}),
				...reference.sizes.flatMap((size): CheckIssue[] => {
					if (sized.has(size)) {
						return [];
					}
					return [
						{
							rule: "perSize/undefined",
							message: `The pattern has no size "${size}".`,
							path: `${reference.path}/${size}`,
						},
					];
				}),
			];
		}
		if (!defined[reference.kind].has(reference.slug)) {
			return [
				{
					rule: "references/undefined",
					message: `The pattern defines no ${reference.kind} "${reference.slug}".`,
					path: reference.path,
				},
			];
		}
		if (closing.has(reference.path)) {
			return [
				{
					rule: "references/loop",
					message: `This makes the formula "${reference.slug}" refer back to itself.`,
					path: reference.path,
				},
			];
		}
		return [];
	}

	return [
		...measurementIssuesIn(pattern, defined.measurement),
		...expressionsIn(pattern).flatMap(({ value, path }) =>
			referencesIn(value, path).flatMap(issuesWith),
		),
	];
}
