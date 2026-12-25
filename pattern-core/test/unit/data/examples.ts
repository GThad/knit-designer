import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pattern } from "../../../src/index.ts";

// The example files: pattern files as they are kept on the filesystem, in
// examples/, for tests to use as givens.

const EXAMPLES_DIR = join(import.meta.dirname, "examples");

/** The names of the example patterns, without `.json`. */
export const EXAMPLES = readdirSync(EXAMPLES_DIR)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

/** The bytes of an example pattern's file. */
export const exampleBytes = (name: string): Buffer =>
	readFileSync(join(EXAMPLES_DIR, `${name}.json`));

/**
 * An example pattern, parsed as plain JSON without read, so tests can use it
 * as a given whether or not read works; read's tests check every example.
 */
export const examplePattern = (name: string): Pattern =>
	JSON.parse(exampleBytes(name).toString("utf8"));
