import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pattern } from "../../../src/index.ts";

// The example files: pattern files as they are kept on the filesystem, in
// example-files/, for tests to use as givens.

const EXAMPLE_FILES_DIR = join(import.meta.dirname, "example-files");

/** The names of the example files, without `.json`. */
export const EXAMPLE_FILES = readdirSync(EXAMPLE_FILES_DIR)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

/** The bytes of an example file. */
export function exampleFileBytes(name: string): Buffer {
	return readFileSync(join(EXAMPLE_FILES_DIR, `${name}.json`));
}

/**
 * The pattern in an example file, parsed as plain JSON without read, so tests can use it
 * as a given whether or not read works; read's tests check every example file.
 */
export function exampleFilePattern(name: string): Pattern {
	return JSON.parse(exampleFileBytes(name).toString("utf8"));
}
