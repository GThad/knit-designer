import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Pattern, read } from "../../src/index.ts";

// The example patterns in test/fixtures/examples/, for tests to use as givens.

const EXAMPLES_DIR = join(import.meta.dirname, "../fixtures/examples");

/** The names of the example patterns, without `.json`. */
export const EXAMPLES = readdirSync(EXAMPLES_DIR)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

/** The bytes of an example pattern's file. */
export const exampleBytes = (name: string): Buffer =>
	readFileSync(join(EXAMPLES_DIR, `${name}.json`));

/** An example pattern, read; throws if it can't be read. */
export const examplePattern = (name: string): Pattern => {
	const result = read(exampleBytes(name));
	if (!result.ok) {
		throw new Error(`${name}.json can't be read`);
	}
	return result.pattern;
};
