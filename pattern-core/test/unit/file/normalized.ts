import type { Pattern } from "../../../src/index.ts";

// A pattern as read and write treat it: neither tells a negative zero from 0.

function zeroed(value: unknown): unknown {
	if (Object.is(value, -0)) {
		return 0;
	}
	if (Array.isArray(value)) {
		return value.map(zeroed);
	}
	if (typeof value === "object" && value !== null) {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, zeroed(item)]),
		);
	}
	return value;
}

/**
 * A pattern as write writes it and read reads it: with every negative zero
 * as 0, and otherwise the same, so still a pattern.
 */
export function normalized(pattern: Pattern): Pattern {
	return zeroed(pattern) as Pattern;
}
