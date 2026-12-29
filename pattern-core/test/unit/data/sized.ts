import {
	evaluate,
	type Pattern,
	type SizedPattern,
} from "../../../src/index.ts";
import { checked } from "./arbitraries/expressions.ts";

/**
 * The pattern, which must pass check and evaluate in the size, as evaluate
 * makes it in that size: test data that doesn't is a mistake in the test
 * data.
 */
export function inSize(
	pattern: Pattern,
	size: string | undefined,
): SizedPattern {
	const result = evaluate(checked(pattern), size);
	if (!result.ok) {
		throw new Error(
			`Test data that evaluate doesn't pass: ${result.issues[0]?.message}`,
		);
	}
	return result.pattern;
}
