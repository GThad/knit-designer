import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse, serialize } from "../../src/index.ts";

const examplesDir = join(import.meta.dirname, "../../../../docs/examples");
const examples = readdirSync(examplesDir).filter((name) =>
	name.endsWith(".json"),
);

describe("docs/examples", () => {
	it("has examples to test", () => {
		expect(examples.length).toBeGreaterThan(0);
	});

	it.each(examples)("%s parses and round-trips exactly", (name) => {
		const text = readFileSync(join(examplesDir, name), "utf8");
		const result = parse(text);
		expect(result.ok || result.diagnostics).toBe(true);
		expect(result.ok && serialize(result.pattern)).toBe(text);
	});
});
