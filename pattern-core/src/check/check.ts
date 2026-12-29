import type { Pattern } from "../file/model/schema/types.ts";
import type { CheckedPattern, CheckResult } from "./model/check.ts";
import { hasBrokenReference } from "./references.ts";
import { hasDuplicateSlug } from "./slugs.ts";

/**
 * Checks a pattern against the format's rules that its shape can't say,
 * which {@link read} leaves to this: each definition that's referred to by
 * slug has a slug of its own in its scope, and each reference in its
 * expressions leads to something it defines.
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
 * An expression's reference must be to a formula, measurement or gauge the
 * pattern defines, and not to a formula that refers back to the one it's
 * in, directly or through others. A perSize has an entry for each of the
 * pattern's sizes and no others, and each size gives each of the pattern's
 * measurements and no others. The slugs that ring markers, stitch holders,
 * pieces and yarns are referred to by aren't checked.
 *
 * @param pattern - A pattern, as {@link read} returns it.
 * @returns The pattern, as a {@link CheckedPattern}, or the issue saying
 * that it breaks a rule.
 */
export function check(pattern: Pattern): CheckResult {
	if (hasDuplicateSlug(pattern) || hasBrokenReference(pattern)) {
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
