import type { RuleException } from "./exception.ts";

// Suppression comments only take effect at the start of a comment, so each
// pattern begins with the comment's opening: `//`, `/*` or `/**`.
const biomeIgnore =
	/(?:\/\/|\/\*+)\s*(?<what>biome-ignore(?:-all|-start)?\s+[^\s:]+)(?::\s*(?<reason>.*))?/u;
const tsDirective =
	/(?:\/\/|\/\*+)\s*(?<what>@ts-(?:expect-error|ignore|nocheck))\b(?<reason>.*)$/u;
// Knip doesn't report unused exports tagged in their JSDoc comment.
const knipTag =
	/^\s*(?:\/\*\*|\*)(?:.*\s)?(?<what>@(?:public|internal|beta|alpha))(?=\s|\*|$)(?<reason>.*)$/u;

const commentEnd = /\s*\*\/\s*\}?\s*$/u;
const reasonPunctuation = /^[\s:\-–—]+/u;

const cleanReason = (text = ""): string =>
	text.replace(commentEnd, "").replace(reasonPunctuation, "").trim();

/**
 * Whether `index` on `line` is outside any string literal opened on that
 * line, judged by counting quotes before it. It tells a suppression comment
 * from one quoted in a string, as in a test fixture.
 */
const outsideQuotes = (line: string, index: number): boolean => {
	const before = line.slice(0, index).replace(/\\./gu, "");
	return ["'", '"', "`"].every((quote) => before.split(quote).length % 2 === 1);
};

const patterns = [
	["Biome", biomeIgnore],
	["TypeScript", tsDirective],
	["Knip", knipTag],
] as const;

/** The first suppression on a line, with the tool it applies to. */
const matchLine = (
	line: string,
): { tool: string; match: RegExpExecArray } | undefined =>
	patterns
		.flatMap(([tool, pattern]) => {
			const match = pattern.exec(line);
			if (match === null || !outsideQuotes(line, match.index)) {
				return [];
			}
			return [{ tool, match }];
		})
		.at(0);

/**
 * Finds the suppression comments in a source file: Biome's `biome-ignore`
 * comments, TypeScript's `@ts-expect-error`, `@ts-ignore` and `@ts-nocheck`,
 * and Knip's export tags (`@public`, `@internal`, `@beta`, `@alpha`).
 */
export const inlineExceptions = (
	file: string,
	text: string,
): RuleException[] => {
	const exceptions: RuleException[] = [];
	for (const [index, line] of text.split("\n").entries()) {
		const found = matchLine(line);
		if (found !== undefined) {
			const { what = "", reason } = found.match.groups ?? {};
			exceptions.push({
				file,
				line: index + 1,
				tool: found.tool,
				what: cleanReason(what),
				reason: cleanReason(reason),
			});
		}
	}
	return exceptions;
};
