import type { Operation, Pattern, RowEntry } from "../model/schema/types.ts";
import type { CheckedPattern, CheckResult } from "./model/check.ts";

/**
 * The lists of a pattern's definitions that share its slugs with it and with
 * its pieces, in the schema's order.
 */
const TOP_LEVEL_LISTS = [
	"sizes",
	"gauges",
	"measurements",
	"formulas",
	"yarns",
] as const;

/** A definition's slug and the set of slugs it must be unique in. */
interface Definition {
	readonly slug: string;
	readonly scope: string;
}

/**
 * The ring markers, clips and stitch holders that `operations` place, in
 * order, with those in operation repeats where they are.
 */
function placementsIn(
	operations: readonly Operation[],
	scope: string,
): Definition[] {
	return operations.flatMap((operation): Definition[] => {
		if ("pm" in operation) {
			return [{ slug: operation.pm.slug, scope }];
		}
		if ("clip" in operation) {
			return [{ slug: operation.clip.slug, scope }];
		}
		if ("hold" in operation) {
			return [{ slug: operation.hold.slug, scope }];
		}
		if ("repeat" in operation) {
			return placementsIn(operation.repeat, scope);
		}
		return [];
	});
}

/** The placements in the rows of `entries`, in order. */
function placementsInRows(
	entries: readonly RowEntry[],
	scope: string,
): Definition[] {
	return entries.flatMap((entry) => {
		if ("operations" in entry) {
			return placementsIn(entry.operations, scope);
		}
		if ("repeat" in entry) {
			return placementsInRows(entry.repeat, scope);
		}
		return [];
	});
}

/**
 * A pattern's definitions that are referred to by slug.
 *
 * @remarks
 * The pattern, its sizes, gauges, measurements, formulas, yarns and pieces
 * share one scope. In each piece, its segments have one, and the ring
 * markers, clips and stitch holders its rows place another: each placement
 * is a use of its own, so a marker taken off and placed again has a new
 * slug.
 */
function definitionsIn(pattern: Pattern): Definition[] {
	return [
		{ slug: pattern.slug, scope: "pattern" },
		...TOP_LEVEL_LISTS.flatMap((list) =>
			pattern[list].map(({ slug }) => ({ slug, scope: "pattern" })),
		),
		...pattern.pieces.flatMap((piece, index) => [
			{ slug: piece.slug, scope: "pattern" },
			...piece.segments.flatMap((segment) => [
				{ slug: segment.slug, scope: `segments ${index}` },
				...placementsInRows(segment.rows, `placements ${index}`),
			]),
		]),
	];
}

/**
 * Whether a slug in `pattern` is taken twice in its scope
 * ({@link definitionsIn}).
 */
function hasDuplicateSlug(pattern: Pattern): boolean {
	const taken = new Set<string>();
	for (const { slug, scope } of definitionsIn(pattern)) {
		// A space can't be in a slug, so the key is a scope's and slug's alone.
		const key = `${scope} ${slug}`;
		if (taken.has(key)) {
			return true;
		}
		taken.add(key);
	}
	return false;
}

/**
 * Checks a pattern against the format's rules that its shape can't say,
 * which {@link read} leaves to this: each definition that's referred to by
 * slug has a slug of its own in its scope.
 *
 * @remarks
 * Never throws. A pattern that breaks any of the rules comes back as one
 * `format/rules` issue for the whole pattern, which doesn't say where or
 * which rule, as {@link read} does for a document of the wrong shape. The
 * pattern, its sizes, gauges, measurements, formulas, yarns and pieces
 * share one scope; each piece's segments have one of their own, and so do
 * the ring markers, clips and stitch holders each piece places. A slug
 * names one use of a marker or holder, so one taken off and placed again
 * needs a new slug.
 *
 * @param pattern - A pattern, as {@link read} returns it.
 * @returns The pattern, as a {@link CheckedPattern}, or the issue saying
 * that it breaks a rule.
 */
export function check(pattern: Pattern): CheckResult {
	if (hasDuplicateSlug(pattern)) {
		return {
			ok: false,
			issues: [
				{
					rule: "format/rules",
					message: "The pattern breaks a rule of the format.",
					path: "",
				},
			],
		};
	}
	// The pattern keeps every rule check checks, which is what the brand says.
	return { ok: true, pattern: pattern as CheckedPattern };
}
