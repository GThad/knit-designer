/** One rule of a CODEOWNERS file: a path pattern and the owners after it. */
interface Rule {
	readonly matches: RegExp;
	readonly owners: readonly string[];
}

const LINE_BREAK = /\r?\n/u;
const WHITESPACE = /\s+/u;
const LEADING_SLASH = /^\//u;
const TRAILING_SLASH = /\/$/u;
const REG_EXP_SYNTAX = /[.*+?^${}()|[\]\\/]/gu;
// A backslash escape, a run of stars, a question mark, or literal text.
const SEGMENT_TOKEN = /\\.|\*+|\?|[^\\*?]+/gu;

function escapeRegExp(text: string): string {
	return text.replace(REG_EXP_SYNTAX, "\\$&");
}

/** One token of a path segment as a regular expression source. */
function tokenSource(token: string): string {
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
}

/**
 * The pattern's body as a regular expression source, with gitignore's
 * wildcards: `*` and `?` stay within one path segment, and `**` as a whole
 * segment spans any number of them. A backslash escapes the next character.
 */
function wildcardSource(body: string): string {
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
			const source = segment.replaceAll(SEGMENT_TOKEN, tokenSource);
			if (index === last) {
				return source;
			}
			return `${source}/`;
		})
		.join("");
}

/**
 * A pattern with a slash at its start or middle is anchored to the
 * repository root; one without matches at any depth.
 */
function prefixSource(anchored: boolean): string {
	if (anchored) {
		return "^";
	}
	return "^(?:.*/)?";
}

/**
 * A trailing slash matches only a directory, and so everything under it; any
 * other pattern matches a file, or a directory and everything under it.
 */
function suffixSource(directoryOnly: boolean): string {
	if (directoryOnly) {
		return "/";
	}
	return "(?:/|$)";
}

/**
 * A CODEOWNERS path pattern as a regular expression over repository-relative
 * file paths, by GitHub's gitignore-like rules.
 */
function patternRegExp(pattern: string): RegExp {
	const trimmed = pattern.replace(TRAILING_SLASH, "");
	const body = trimmed.replace(LEADING_SLASH, "");
	return new RegExp(
		prefixSource(trimmed.includes("/")) +
			wildcardSource(body) +
			suffixSource(pattern.endsWith("/")),
		"u",
	);
}

/** A line's words up to a comment, which a word starting with `#` begins. */
function wordsOf(line: string): string[] {
	const words = line.trim().split(WHITESPACE);
	const commentAt = words.findIndex((word) => word.startsWith("#"));
	if (commentAt === -1) {
		return words;
	}
	return words.slice(0, commentAt);
}

/**
 * The rules of a CODEOWNERS file, in order, skipping blank lines and
 * comments.
 */
export function parseCodeowners(text: string): Rule[] {
	return text
		.split(LINE_BREAK)
		.map(wordsOf)
		.filter(([pattern]) => pattern !== undefined && pattern !== "")
		.map(([pattern = "", ...owners]) => ({
			matches: patternRegExp(pattern),
			owners,
		}));
}

/**
 * The files that have an owner. As on GitHub, the last rule that matches a
 * file decides, so a later rule without owners releases it.
 */
export function ownedFiles(
	rules: readonly Rule[],
	files: readonly string[],
): string[] {
	return files.filter((file) => {
		const rule = rules.findLast(({ matches }) => matches.test(file));
		return rule !== undefined && rule.owners.length > 0;
	});
}
