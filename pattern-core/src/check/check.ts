import type { Pattern } from "../model/schema/types.ts";
import type { CheckedPattern, CheckResult } from "./model/check.ts";
import { referenceIssuesIn } from "./references.ts";
import { duplicateSlugIn } from "./slugs.ts";

/**
 * Checks a pattern against the format's rules that its shape can't say,
 * which {@link read} leaves to this: each definition that's referred to by
 * slug has a slug of its own in its scope, and each reference leads to
 * something the pattern defines.
 *
 * @remarks
 * Never throws. The pattern, its sizes, gauges, measurements, formulas,
 * yarns and pieces share one scope; each piece's segments have one of their
 * own, and so do the ring markers, clips and stitch holders each piece
 * places. A slug names one use of a marker or holder, so one taken off and
 * placed again needs a new slug. A slug taken twice comes back as one
 * issue, at the first place one is, since a reference to it could mean
 * either definition.
 *
 * Otherwise, each reference that doesn't lead anywhere is an issue of its
 * own, in document order: an expression's reference to a formula,
 * measurement or gauge the pattern doesn't define, or to a formula that
 * refers back to the one it's in, directly or through others; a perSize
 * without an entry for one of the pattern's sizes, or with one for a size it
 * doesn't have; and a size that doesn't give one of the pattern's
 * measurements, or gives one it doesn't define. A loop of formulas is
 * reported once, at the reference that closes it. The slugs that ring
 * markers, stitch holders, pieces and yarns are referred to by aren't
 * checked.
 *
 * @param pattern - A pattern, as {@link read} returns it.
 * @returns The pattern, as a {@link CheckedPattern}, or the issues saying
 * which rules it breaks.
 */
export function check(pattern: Pattern): CheckResult {
	const duplicate = duplicateSlugIn(pattern);
	if (duplicate !== undefined) {
		return {
			ok: false,
			issues: [
				{
					rule: "slugs/duplicate",
					message: "Another definition already has this slug.",
					path: duplicate,
				},
			],
		};
	}
	const issues = referenceIssuesIn(pattern);
	if (issues.length > 0) {
		return { ok: false, issues };
	}
	// The pattern keeps every rule check checks, which is what the brand says.
	return { ok: true, pattern: pattern as CheckedPattern };
}
