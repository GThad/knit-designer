import { describe, expect, it } from "vitest";
import { formatReport, type RuleException } from "../../src/exception.ts";

const exception = (
	file: string,
	line: number,
	reason = "why",
): RuleException => ({ file, line, tool: "Biome", what: "off", reason });

describe("formatReport", () => {
	it("groups by the deepest package, with the repository root last", () => {
		const report = formatReport(
			[
				exception("biome.jsonc", 1, ""),
				exception("scripts/a/src/x.ts", 2),
				exception("app/src/b.ts", 1),
				exception("scripts/a/src/x.ts", 1),
			],
			[".", "app", "scripts/a"],
		);
		expect(report).toBe(
			[
				"Rule exceptions: 4",
				"",
				"app: 1",
				"  app/src/b.ts:1  Biome: off",
				"      why",
				"",
				"scripts/a: 2",
				"  scripts/a/src/x.ts:1  Biome: off",
				"      why",
				"  scripts/a/src/x.ts:2  Biome: off",
				"      why",
				"",
				"repository root: 1",
				"  biome.jsonc:1  Biome: off",
				"      (no reason given)",
				"",
			].join("\n"),
		);
	});

	it("reports a total of zero when nothing is switched off", () => {
		expect(formatReport([], ["."])).toBe("Rule exceptions: 0\n");
	});
});
