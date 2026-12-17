import { type Pattern, PatternSchema } from "./schema.ts";

const INDENT = 2;

/**
 * Writes a pattern in the agreed file layout: two-space indentation, a final
 * newline, and top-level keys in schema order, so the same pattern always
 * produces the same text.
 */
export const serialize = (pattern: Pattern): string => {
	const ordered: Record<string, unknown> = {};
	for (const key of Object.keys(PatternSchema.properties)) {
		if (key in pattern) {
			ordered[key] = pattern[key as keyof Pattern];
		}
	}
	return `${JSON.stringify(ordered, null, INDENT)}\n`;
};
