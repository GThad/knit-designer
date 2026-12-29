import type { Pattern } from "../../model/schema/types.ts";

// The types checking a pattern works with.

/**
 * The brand only {@link check} gives a pattern. It has no value: it exists
 * only in types.
 */
declare const CHECKED: unique symbol;

/** The rules {@link check} checks a pattern by, each named `category/rule`. */
export const CHECK_RULES = [
	// Two definitions that must have slugs of their own have the same one, so
	// a reference to it could mean either.
	"slugs/duplicate",
	// An expression refers to a formula, measurement or gauge the pattern
	// doesn't define.
	"references/undefined",
	// An expression in a formula refers to a formula that refers back to it,
	// directly or through others, so none of them can be worked out.
	"references/loop",
	// A perSize has no entry for one of the pattern's sizes.
	"perSize/missing",
	// A perSize has an entry for a size the pattern doesn't have.
	"perSize/undefined",
	// A size doesn't give one of the measurements the pattern defines.
	"measurements/missing",
	// A size gives a measurement the pattern doesn't define.
	"measurements/undefined",
] as const;

/** One of the {@link CHECK_RULES}. */
export type CheckRule = (typeof CHECK_RULES)[number];

/**
 * A pattern that {@link check} found nothing wrong with: of the format's
 * shape, as {@link read} returns it, and keeping the rules a shape can't
 * say, such as each definition having a slug of its own and each reference
 * in its expressions leading to something it defines.
 *
 * @remarks
 * Only `check` makes one, so code that takes one, such as evaluating a
 * pattern, can rely on the rules without checking them again. It is a
 * {@link Pattern} wherever one is read.
 */
export type CheckedPattern = Pattern & {
	/** The brand, which only `check` gives a pattern. */
	readonly [CHECKED]: true;
};

/**
 * A reason a pattern doesn't pass {@link check}, pointing at where in it it
 * is.
 *
 * @remarks
 * Every check issue stops the pattern being checked, so none has a severity.
 */
export interface CheckIssue {
	/** The rule the pattern breaks. */
	readonly rule: CheckRule;
	/** What is wrong, for people. */
	readonly message: string;
	/** Where it is, as a JSON Pointer into the pattern; the empty string is the whole pattern. */
	readonly path: string;
}

/**
 * The result of checking a pattern: the checked pattern, or the issues that
 * say why it doesn't pass.
 */
export type CheckResult =
	| {
			/** True: the pattern passed. */
			readonly ok: true;
			/** The pattern, as it was given. */
			readonly pattern: CheckedPattern;
	  }
	| {
			/** False: the pattern doesn't pass. */
			readonly ok: false;
			/** Why not. */
			readonly issues: readonly CheckIssue[];
	  };
