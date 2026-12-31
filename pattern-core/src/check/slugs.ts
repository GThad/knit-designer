import type { Pattern, RowEntry } from "../file/model/schema/types.ts";
import { operationsIn, rowEntriesIn } from "./utils.ts";

// Each definition's slug is its own in its scope.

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
 * The ring markers, clips and stitch holders placed in the rows of
 * `entries`, in order, with those in repeats where they are.
 */
function placementsIn(
	entries: readonly RowEntry[],
	scope: string,
): Definition[] {
	return rowEntriesIn(entries).flatMap((entry) => {
		if (entry.type !== "row") {
			return [];
		}
		return operationsIn(entry.operations).flatMap((operation): Definition[] => {
			switch (operation.type) {
				case "pm":
				case "clip":
					return [{ slug: operation.marker.slug, scope }];
				case "hold":
					return [{ slug: operation.holder.slug, scope }];
				case "work":
				case "repeat":
				case "sm":
				case "rm":
				case "resume":
				case "pickUp":
				case "catch":
					return [];
				default:
					return operation satisfies never;
			}
		});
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
				...placementsIn(segment.rows, `placements ${index}`),
			]),
		]),
	];
}

/**
 * Whether a slug in `pattern` is taken twice in its scope
 * ({@link definitionsIn}).
 */
export function hasDuplicateSlug(pattern: Pattern): boolean {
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
