/** One rule of a CODEOWNERS file: a path pattern and the owners after it. */
interface Rule {
	readonly matches: RegExp;
	readonly owners: readonly string[];
}

const lineBreak = /\r?\n/u;
const whitespace = /\s+/u;
const leadingSlash = /^\//u;
const trailingSlash = /\/$/u;
const regExpSyntax = /[.*+?^${}()|[\]\\/]/gu;
// A backslash escape, a run of stars, a question mark, or literal text.
const segmentToken = /\\.|\*+|\?|[^\\*?]+/gu;

const escapeRegExp = (text: string): string =>
	text.replace(regExpSyntax, "\\$&");

/** One token of a path segment as a regular expression source. */
const tokenSource = (token: string): string => {
	if (token.startsWith("*")) {
		return "[^/]*";
	}
	if (token === "?") {
		return "[^/]";
	}
	if (token.startsWith("\\")) {
		return escapeRegExp(token.slice(1));
	}
	return escapeRegExp(token);
};

/**
 * The pattern's body as a regular expression source, with gitignore's
 * wildcards: `*` and `?` stay within one path segment, and `**` as a whole
 * segment spans any number of them. A backslash escapes the next character.
 */
const wildcardSource = (body: string): string => {
	const segments = body.split("/");
	const last = segments.length - 1;
	return segments
		.map((segment, index) => {
			if (segment === "**" && index === last) {
				return ".*";
			}
			if (segment === "**") {
				return "(?:.*/)?";
			}
			const source = segment.replaceAll(segmentToken, tokenSource);
			if (index === last) {
				return source;
			}
			return `${source}/`;
		})
		.join("");
};

/**
 * A pattern with a slash at its start or middle is anchored to the
 * repository root; one without matches at any depth.
 */
const prefixSource = (anchored: boolean): string => {
	if (anchored) {
		return "^";
	}
	return "^(?:.*/)?";
};

/**
 * A trailing slash matches only a directory, and so everything under it; any
 * other pattern matches a file, or a directory and everything under it.
 */
const suffixSource = (directoryOnly: boolean): string => {
	if (directoryOnly) {
		return "/";
	}
	return "(?:/|$)";
};

/**
 * A CODEOWNERS path pattern as a regular expression over repository-relative
 * file paths, by GitHub's gitignore-like rules.
 */
const patternRegExp = (pattern: string): RegExp => {
	const trimmed = pattern.replace(trailingSlash, "");
	const body = trimmed.replace(leadingSlash, "");
	return new RegExp(
		prefixSource(trimmed.includes("/")) +
			wildcardSource(body) +
			suffixSource(pattern.endsWith("/")),
		"u",
	);
};

/** A line's words up to a comment, which a word starting with `#` begins. */
const wordsOf = (line: string): string[] => {
	const words = line.trim().split(whitespace);
	const commentAt = words.findIndex((word) => word.startsWith("#"));
	if (commentAt === -1) {
		return words;
	}
	return words.slice(0, commentAt);
};

/**
 * The rules of a CODEOWNERS file, in order, skipping blank lines and
 * comments.
 */
export const parseCodeowners = (text: string): Rule[] =>
	text
		.split(lineBreak)
		.map(wordsOf)
		.filter(([pattern]) => pattern !== undefined && pattern !== "")
		.map(([pattern = "", ...owners]) => ({
			matches: patternRegExp(pattern),
			owners,
		}));

/**
 * The files that have an owner. As on GitHub, the last rule that matches a
 * file decides, so a later rule without owners releases it.
 */
export const ownedFiles = (
	rules: readonly Rule[],
	files: readonly string[],
): string[] =>
	files.filter((file) => {
		const rule = rules.findLast(({ matches }) => matches.test(file));
		return rule !== undefined && rule.owners.length > 0;
	});
