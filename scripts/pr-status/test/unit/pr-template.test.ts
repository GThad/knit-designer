import { describe, expect, it } from "vitest";
import { templateProblems } from "../../src/pr-template.ts";

const template = [
	"## Summary",
	"",
	"<!-- What and why. -->",
	"",
	"## Testing",
	"",
	"<!-- How. -->",
	"",
].join("\n");

describe("templateProblems", () => {
	it("accepts a description that fills every section", () => {
		const body = "## Summary\n\nAdds a parser.\n\n## Testing\n\nUnit tests.\n";
		expect(templateProblems(template, body)).toEqual([]);
	});

	it("reports missing sections", () => {
		const body = "## Summary\n\nAdds a parser.\n";
		expect(templateProblems(template, body)).toEqual([
			'Missing section "## Testing".',
		]);
	});

	it("treats a section holding only the placeholder comment as empty", () => {
		const body =
			"## Summary\n\n<!-- What and why. -->\n\n## Testing\n\nUnit tests.\n";
		expect(templateProblems(template, body)).toEqual([
			'Section "## Summary" is empty.',
		]);
	});

	it("reports a description that ignores the template", () => {
		expect(templateProblems(template, "Small fix.")).toHaveLength(2);
	});
});
