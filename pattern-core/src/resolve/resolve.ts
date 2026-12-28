import type { Pattern } from "../model/schema/types.ts";
import { join } from "./edges/join.ts";
import { evaluate } from "./evaluate/evaluate.ts";
import { expand } from "./expand/expand.ts";
import { knit } from "./knit/knit.ts";
import { layOut } from "./layout/layout.ts";
import type { ResolvedPattern } from "./model/resolved.ts";

/**
 * Resolves a pattern in one size: runs every stage, in order. Its counts are
 * evaluated, its repeats expanded into rows, its rows knit into a fabric, and
 * the fabric's pieces joined and laid out.
 *
 * @remarks
 * The pattern is assumed to be valid; checking that is mostly future work.
 * Each stage reports the problems it finds, and carries on past them.
 *
 * @param pattern - The pattern.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns Each stage's output.
 */
export function resolve(
	pattern: Pattern,
	size: string | undefined,
): ResolvedPattern {
	const expanded = expand(evaluate(pattern, size));
	const { fabric, trace } = knit(expanded);
	return {
		expanded,
		fabric,
		trace,
		joins: join(fabric, expanded.finishing),
		layout: layOut(fabric),
	};
}
