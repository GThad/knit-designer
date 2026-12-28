import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pattern } from "../../../src/index.ts";

// The example files: pattern files as they are kept on the filesystem, in
// example-files/, for tests to use as givens and properties to try first.

const EXAMPLE_FILES_DIR = join(import.meta.dirname, "example-files");

/** The names of the example files, without `.json`. */
export const EXAMPLE_FILES: readonly string[] = readdirSync(EXAMPLE_FILES_DIR)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

/** The example files' bytes, in the order of their names. */
export const EXAMPLE_FILE_BYTES: readonly Uint8Array[] = EXAMPLE_FILES.map(
	(name) =>
		new Uint8Array(readFileSync(join(EXAMPLE_FILES_DIR, `${name}.json`))),
);

/**
 * The example files' patterns, parsed as plain JSON without read, so tests can
 * use them as givens whether or not read works; read's tests check every
 * example file.
 */
export const EXAMPLE_FILE_PATTERNS: readonly Pattern[] = EXAMPLE_FILE_BYTES.map(
	(bytes) => JSON.parse(new TextDecoder().decode(bytes)),
);

/**
 * An example file's pattern, parsed as plain JSON without read.
 *
 * @param name - The file's name, without `.json`.
 * @returns The pattern.
 */
export function exampleFilePattern(name: string): Pattern {
	const index = EXAMPLE_FILES.indexOf(name);
	const pattern = EXAMPLE_FILE_PATTERNS[index];
	if (pattern === undefined) {
		throw new Error(`No example file is named ${name}`);
	}
	return pattern;
}
