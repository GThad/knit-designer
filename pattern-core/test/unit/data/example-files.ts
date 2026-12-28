import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Pattern } from "../../../src/index.ts";

// The example files: pattern files as they are kept on the filesystem, in
// example-files/, for tests to use as givens and properties to try first.

const EXAMPLE_FILES_DIR = join(import.meta.dirname, "example-files");

/** An example file. */
interface ExampleFile {
	/** Its name, without `.json`. */
	readonly name: string;
	/** Its bytes. */
	readonly bytes: Uint8Array;
	/**
	 * Its pattern, parsed as plain JSON without read, so tests can use it as a
	 * given whether or not read works; read's tests check every example file.
	 */
	readonly pattern: Pattern;
}

/** The example files, in the order of their names. */
export const EXAMPLE_FILES: readonly ExampleFile[] = readdirSync(
	EXAMPLE_FILES_DIR,
)
	.filter((fileName) => fileName.endsWith(".json"))
	.map((fileName) => {
		const bytes = new Uint8Array(
			readFileSync(join(EXAMPLE_FILES_DIR, fileName)),
		);
		return {
			name: fileName.slice(0, -".json".length),
			bytes,
			pattern: JSON.parse(new TextDecoder().decode(bytes)),
		};
	});

/** The example files' bytes, in the order of their names. */
export const EXAMPLE_FILE_BYTES: readonly Uint8Array[] = EXAMPLE_FILES.map(
	(file) => file.bytes,
);

/** The example files' patterns, in the order of their names. */
export const EXAMPLE_FILE_PATTERNS: readonly Pattern[] = EXAMPLE_FILES.map(
	(file) => file.pattern,
);
