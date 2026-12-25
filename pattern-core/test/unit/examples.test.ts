import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { read, write } from "../../src/index.ts";

const examplesDir = join(import.meta.dirname, "../fixtures/examples");
const examples = readdirSync(examplesDir).filter((name) =>
	name.endsWith(".json"),
);

describe("example patterns", () => {
	it("has examples to test", () => {
		expect(examples.length).toBeGreaterThan(0);
	});

	it.each(examples)("%s reads and round-trips byte for byte", (name) => {
		const bytes = readFileSync(join(examplesDir, name));
		const result = read(bytes);
		expect(result.ok || result.diagnostics).toBe(true);
		expect(result.ok && Buffer.from(write(result.pattern))).toEqual(bytes);
	});
});
