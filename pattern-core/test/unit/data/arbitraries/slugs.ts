import { fc } from "@fast-check/vitest";
import type { Pattern } from "../../../../src/index.ts";
import { MAX_SLUG_LENGTH } from "../../../../src/model/schema/common.ts";
import { isObject, type JsonValue } from "./json.ts";
import {
	type Modified,
	modified,
	modifiedAt,
	type Path,
	replacingBy,
} from "./modifiers.ts";
import { PATTERNS } from "./patterns.ts";

// The slugs of a pattern's definitions, which the format requires to be
// unique in their scope: the pattern's, its sizes', gauges', measurements',
// formulas', yarns' and pieces' across all of them; each piece's segments'
// within it; and the ring markers, clips and stitch holders each piece's
// rows place, within it. check checks them; read doesn't, so PATTERNS can
// take a slug twice, and UNIQUE_SLUG_PATTERNS are PATTERNS with a slug
// already taken in its scope renamed. The modifiers here copy one
// definition's slug onto another, making it taken twice or, between scopes,
// not; placements.ts adds placements to a pattern's rows.

/** The pattern itself, and the lists of definitions that share its slugs, in the schema's order. */
const DEFINITION_LISTS = [
	"pattern",
	"sizes",
	"gauges",
	"measurements",
	"formulas",
	"yarns",
	"pieces",
] as const;

/** The keys of the operations that place a definition: a ring marker, a clip and a stitch holder. */
const PLACEMENTS = ["pm", "clip", "hold"] as const;

/** One of the {@link PLACEMENTS}. */
type Placement = (typeof PLACEMENTS)[number];

/** What a definition is: in one of the {@link DEFINITION_LISTS}, a segment, or placed. */
type DefinitionKind =
	(typeof DEFINITION_LISTS)[number] | "segments" | Placement;

/** Every pair of `kinds`, the earlier first, a kind paired with itself but `except` included. */
function pairsOf<Kind>(
	kinds: readonly Kind[],
	ordered: boolean,
	except?: Kind,
): (readonly [Kind, Kind])[] {
	return kinds.flatMap((earlier, index) => {
		let laters = kinds.slice(index);
		if (ordered) {
			laters = [...kinds];
		}
		return laters
			.filter((later) => later !== except)
			.map((later) => [earlier, later] as const);
	});
}

/**
 * Every pair of definition lists, the earlier first, a list paired with
 * itself included: there is only one pattern, so it isn't.
 */
const DEFINITION_LIST_PAIRS = pairsOf(DEFINITION_LISTS, false, "pattern");

/**
 * Every pair of placements, in either order, as a piece's rows can place
 * them in either.
 */
const PLACEMENT_PAIRS = pairsOf(PLACEMENTS, true);

/** A definition's slug: what kind of definition it is, and where. */
interface Slugged {
	readonly kind: DefinitionKind;
	readonly path: Path;
}

/** A copy of the slug at `from` onto the definition whose slug is at `to`. */
interface SlugCopy {
	readonly from: Path;
	readonly to: Path;
}

/** Makes the copies of slugs a pattern allows for, to modify it by one. */
type Copies = (pattern: Pattern) => readonly SlugCopy[];

/** Gives a pattern's scopes of one kind: a list of slugs that must be unique in each. */
type Scopes = (pattern: Pattern) => readonly (readonly Slugged[])[];

/** The value at `path` in `value`. */
function valueAt(value: JsonValue, path: Path): JsonValue {
	let current: JsonValue = value;
	for (const key of path) {
		// A path in a document only goes through its arrays and objects.
		current = (current as Record<string | number, JsonValue>)[key] as JsonValue;
	}
	return current;
}

/** The slug at `path` in `pattern`. */
function slugAt(pattern: Pattern, path: Path): string {
	// A slug path leads to a slug.
	return valueAt(pattern, path) as string;
}

/** The pattern's slug and its definition lists', in one scope. */
function topLevelScopes(pattern: Pattern): Slugged[][] {
	return [
		DEFINITION_LISTS.flatMap((kind): Slugged[] => {
			if (kind === "pattern") {
				return [{ kind, path: ["slug"] }];
			}
			return pattern[kind].map((_, index) => ({
				kind,
				path: [kind, index, "slug"],
			}));
		}),
	];
}

/** Each piece's segments' slugs, a scope for each piece. */
function segmentScopes(pattern: Pattern): Slugged[][] {
	return pattern.pieces.map((piece, index) =>
		piece.segments.map((_, segment) => ({
			kind: "segments",
			path: ["pieces", index, "segments", segment, "slug"],
		})),
	);
}

/** The placements in `value`, at `path`, in order. */
function placementsIn(value: JsonValue, path: Path): Slugged[] {
	if (Array.isArray(value)) {
		return value.flatMap((item: JsonValue, index) =>
			placementsIn(item, [...path, index]),
		);
	}
	if (!isObject(value)) {
		return [];
	}
	return Object.entries(value).flatMap(([key, item]) => {
		const placement = PLACEMENTS.find((each) => each === key);
		if (placement !== undefined && isObject(item)) {
			return [{ kind: placement, path: [...path, key, "slug"] }];
		}
		return placementsIn(item, [...path, key]);
	});
}

/** The slugs of the placements in each piece's rows, a scope for each piece. */
function placementScopes(pattern: Pattern): Slugged[][] {
	return pattern.pieces.map((piece, index) =>
		placementsIn(piece.segments, ["pieces", index, "segments"]),
	);
}

/**
 * Copies of the slug of a definition of kind `earlier` onto one of kind
 * `later` after it in a scope of `scopes`, which makes the later one's slug
 * taken.
 */
function earlierSlugCopies(
	scopes: Scopes,
	earlier: DefinitionKind,
	later: DefinitionKind,
): Copies {
	return (pattern) =>
		scopes(pattern).flatMap((scope) =>
			scope.flatMap((to, index) => {
				if (to.kind !== later) {
					return [];
				}
				return scope
					.slice(0, index)
					.filter((from) => from.kind === earlier)
					.map((from) => ({ from: from.path, to: to.path }));
			}),
		);
}

/**
 * Copies onto a definition in a scope of `scopes` of a slug at one of the
 * paths `froms` gives for that scope, which no other definition in the
 * scope has, so that the scope's slugs stay unique.
 */
function slugCopiesFrom(
	scopes: Scopes,
	froms: (pattern: Pattern, scope: number) => readonly Path[],
): Copies {
	return (pattern) =>
		scopes(pattern).flatMap((scope, index) =>
			scope.flatMap(({ path: to }) =>
				froms(pattern, index)
					.filter((from) =>
						scope.every(
							({ path: other }) =>
								other === to ||
								slugAt(pattern, other) !== slugAt(pattern, from),
						),
					)
					.map((from) => ({ from, to })),
			),
		);
}

/** The slugs in the scopes of `scopes` but one, the one at `except`. */
function slugsOutside(scopes: Scopes) {
	return (pattern: Pattern, except: number): Path[] =>
		scopes(pattern)
			.filter((_, index) => index !== except)
			.flat()
			.map(({ path }) => path);
}

/** The pattern's slug and its definition lists' slugs. */
function topLevelSlugs(pattern: Pattern): Path[] {
	return topLevelScopes(pattern)
		.flat()
		.map(({ path }) => path);
}

/** Copies of a segment's slug onto a segment of another piece. */
function otherPieceSegmentSlugCopies(pattern: Pattern): readonly SlugCopy[] {
	return slugCopiesFrom(segmentScopes, slugsOutside(segmentScopes))(pattern);
}

/** Copies of the slug of the pattern or one of its definition lists' onto a segment. */
function topLevelSlugCopiesOntoSegments(pattern: Pattern): readonly SlugCopy[] {
	return slugCopiesFrom(segmentScopes, topLevelSlugs)(pattern);
}

/** Copies of a placement's slug onto a placement in another piece. */
function otherPiecePlacementSlugCopies(pattern: Pattern): readonly SlugCopy[] {
	return slugCopiesFrom(
		placementScopes,
		slugsOutside(placementScopes),
	)(pattern);
}

/**
 * Copies onto a placement of the slug of the pattern, one of its definition
 * lists' or a segment of the placement's piece.
 */
function otherScopeSlugCopiesOntoPlacements(
	pattern: Pattern,
): readonly SlugCopy[] {
	return slugCopiesFrom(placementScopes, (_, piece) => [
		...topLevelSlugs(pattern),
		...(segmentScopes(pattern)[piece] ?? []).map(({ path }) => path),
	])(pattern);
}

/** Copies of a slug onto a later definition of the same kind in the same scope. */
function earlierTopLevelSlugCopies(
	earlier: DefinitionKind,
	later: DefinitionKind,
): Copies {
	return earlierSlugCopies(topLevelScopes, earlier, later);
}

/** Copies of a segment's slug onto a later segment of the same piece. */
function earlierSegmentSlugCopies(pattern: Pattern): readonly SlugCopy[] {
	return earlierSlugCopies(segmentScopes, "segments", "segments")(pattern);
}

/** Copies of a placement's slug of kind `earlier` onto a later one of kind `later` in the same piece. */
function earlierPlacementSlugCopies(
	earlier: Placement,
	later: Placement,
): Copies {
	return earlierSlugCopies(placementScopes, earlier, later);
}

/** Whether a pattern allows for any of the copies `copies` makes. */
function hasSlugCopies(copies: Copies) {
	return (pattern: Pattern): boolean => copies(pattern).length > 0;
}

/**
 * The pattern with one of the copies `copies` makes, which it must allow
 * for, done: the path is the slug's that was copied onto.
 */
function withSlugCopied(copies: Copies) {
	return (pattern: Pattern): fc.Arbitrary<Modified> =>
		fc
			.constantFrom(...copies(pattern))
			.chain(({ from, to }) =>
				modifiedAt(pattern, [{ path: to }], () =>
					fc.constant(replacingBy(slugAt(pattern, from))),
				),
			);
}

/** The `-`s a slug cut short can end in, which a slug can't. */
const TRAILING_DASHES = /-+$/u;

/**
 * The slug `slug` with `-2`, `-3` and so on after it, the first not in
 * `taken`, cut short to stay a slug no longer than the format allows.
 */
function freshSlug(slug: string, taken: ReadonlySet<string>): string {
	// Room for a `-` and seven digits, more renamings than a pattern has slugs.
	const stem = slug.slice(0, MAX_SLUG_LENGTH - 8).replace(TRAILING_DASHES, "");
	let number = 2;
	while (taken.has(`${stem}-${number}`)) {
		number += 1;
	}
	return `${stem}-${number}`;
}

/** Every scope in a pattern. */
function scopesIn(pattern: Pattern): Slugged[][] {
	return [
		...topLevelScopes(pattern),
		...segmentScopes(pattern),
		...placementScopes(pattern),
	];
}

/**
 * A pattern with each slug unique in its scope: a slug already taken in its
 * scope is renamed with {@link freshSlug}, to a slug taken in none.
 */
function withUniqueSlugs(pattern: Pattern): Pattern {
	const scopes = scopesIn(pattern);
	const used = new Set(scopes.flat().map(({ path }) => slugAt(pattern, path)));
	const renamings = scopes.flatMap((scope) => {
		const taken = new Set<string>();
		return scope.flatMap(({ path }) => {
			const slug = slugAt(pattern, path);
			if (!taken.has(slug)) {
				taken.add(slug);
				return [];
			}
			const fresh = freshSlug(slug, used);
			taken.add(fresh);
			used.add(fresh);
			return [{ path, fresh }];
		});
	});
	// Renaming slugs leaves a pattern.
	return renamings.reduce<JsonValue>(
		(document, { path, fresh }) => modified(document, path, replacingBy(fresh)),
		pattern,
	) as Pattern;
}

/** Any pattern the format allows whose slugs are each unique in their scope: what check passes. */
const UNIQUE_SLUG_PATTERNS: fc.Arbitrary<Pattern> =
	PATTERNS.map(withUniqueSlugs);

export type { Placement };
export {
	DEFINITION_LIST_PAIRS,
	earlierPlacementSlugCopies,
	earlierSegmentSlugCopies,
	earlierTopLevelSlugCopies,
	freshSlug,
	hasSlugCopies,
	otherPiecePlacementSlugCopies,
	otherPieceSegmentSlugCopies,
	otherScopeSlugCopiesOntoPlacements,
	PLACEMENT_PAIRS,
	placementScopes,
	slugAt,
	topLevelSlugCopiesOntoSegments,
	UNIQUE_SLUG_PATTERNS,
	valueAt,
	withSlugCopied,
};
