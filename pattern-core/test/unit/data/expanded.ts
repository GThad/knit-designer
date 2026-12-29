import {
	type ExpandedPattern,
	expand,
	type SizedPattern,
} from "../../../src/index.ts";
import { EXAMPLE_FILES } from "./example-files.ts";
import { inSize } from "./sized.ts";

// Patterns with their rows written out, as expanding makes them: what
// knitting starts from.

/**
 * The pattern, which must expand, as expand makes it: test data that
 * doesn't is a mistake in the test data.
 */
export function expanded(pattern: SizedPattern): ExpandedPattern {
	const result = expand(pattern);
	if (!result.ok) {
		throw new Error(
			`Test data that expand doesn't pass: ${result.issues[0]?.message}`,
		);
	}
	return result.pattern;
}

/** The example files in their first size, with their rows written out. */
export const EXPANDED_EXAMPLES: readonly ExpandedPattern[] = EXAMPLE_FILES.map(
	({ pattern }) => expanded(inSize(pattern, pattern.sizes[0].slug)),
);
