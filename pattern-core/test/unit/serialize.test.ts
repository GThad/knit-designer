import { describe, expect, it } from "vitest";
import { FORMAT_VERSION, type Pattern, serialize } from "../../src/index.ts";

describe("serialize", () => {
	it("writes top-level keys in schema order with a final newline", () => {
		const pattern: Pattern = {
			pieces: [],
			operations: [],
			yarns: [],
			construction: "flat",
			label: "Swatch",
			version: FORMAT_VERSION,
		};
		expect(serialize(pattern)).toBe(
			`${JSON.stringify(
				{
					version: FORMAT_VERSION,
					label: "Swatch",
					construction: "flat",
					yarns: [],
					operations: [],
					pieces: [],
				},
				null,
				2,
			)}\n`,
		);
	});
});
