// What a file's text says about its layout, apart from the value it holds:
// its keys in the order they are written, and each line's indent and level.
// write's tests check each of these on its own.

/** Decodes UTF-8 and throws for anything else, keeping a byte order mark as U+FEFF. */
const UTF8 = new TextDecoder("utf-8", {
	fatal: true,
	// biome-ignore lint/style/useNamingConvention: the option is named ignoreBOM.
	ignoreBOM: true,
});

/**
 * A JSON string as written: quotes around characters other than quotes and
 * backslashes, and escapes. JSON escapes newlines, so it never spans lines.
 */
const STRING_TOKEN = /"(?:[^"\\]|\\.)*"/gu;

/** A colon, after any whitespace, where a search starts: after a key. */
const COLON = /\s*:/uy;

/** A line that starts by closing an object or array. */
const CLOSING_LINE = /^\s*[}\]]/u;

/** The spaces a line starts with. */
const LEADING_SPACES = /^ */u;

/** The newline at the end of a text. */
const FINAL_NEWLINE = /\n$/u;

const OPENING_BRACKETS = /[{[]/gu;

const CLOSING_BRACKETS = /[}\]]/gu;

/** A file's text, which must be UTF-8: a byte order mark stays, as U+FEFF. */
function textOf(bytes: Uint8Array): string {
	return UTF8.decode(bytes);
}

/** Whether a JSON string that ends at `end` in a text is a key. */
function isKey(text: string, end: number): boolean {
	COLON.lastIndex = end;
	return COLON.test(text);
}

/** The keys a JSON text writes, in the order it writes them. */
function keysIn(text: string): string[] {
	return [...text.matchAll(STRING_TOKEN)]
		.filter((match) => isKey(text, match.index + match[0].length))
		.map(([string]) => String(JSON.parse(string)));
}

/**
 * The keys of a value's objects, depth first, each object's in its own
 * order: what a file of the value written in that order has.
 */
function keysOf(value: unknown): string[] {
	if (Array.isArray(value)) {
		return value.flatMap(keysOf);
	}
	if (typeof value === "object" && value !== null) {
		return Object.entries(value).flatMap(([key, item]: [string, unknown]) => [
			key,
			...keysOf(item),
		]);
	}
	return [];
}

/** A text's lines, without the newline that ends the last. */
function linesOf(text: string): string[] {
	return text.replace(FINAL_NEWLINE, "").split("\n");
}

/** How many spaces each line of a text starts with. */
function indentsIn(text: string): number[] {
	return linesOf(text).map(
		(line) => LEADING_SPACES.exec(line)?.[0].length ?? 0,
	);
}

/** How many objects and arrays a line opens, less how many it closes. */
function depthChange(line: string): number {
	const brackets = line.replace(STRING_TOKEN, "");
	return (
		(brackets.match(OPENING_BRACKETS)?.length ?? 0) -
		(brackets.match(CLOSING_BRACKETS)?.length ?? 0)
	);
}

/**
 * Each line's level: how many objects and arrays it is inside. A line that
 * closes one is at the level of the line that opened it.
 */
function levelsIn(text: string): number[] {
	const levels: number[] = [];
	let depth = 0;
	for (const line of linesOf(text)) {
		levels.push(depth - Number(CLOSING_LINE.test(line)));
		depth += depthChange(line);
	}
	return levels;
}

export { indentsIn, keysIn, keysOf, levelsIn, textOf };
