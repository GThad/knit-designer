import { describe, expect, it } from "vitest";
import { eventBody, templateProblems } from "../../src/pr-template.ts";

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

// Payloads are built from JSON text, as Actions writes them, because their
// keys are snake_case.
describe("eventBody", () => {
	it("reads the description from a pull_request event", () => {
		const event = JSON.parse('{"pull_request":{"body":"## Summary"}}');
		expect(eventBody(event)).toBe("## Summary");
	});

	it("reads an empty description, which the payload gives as null", () => {
		const event = JSON.parse('{"pull_request":{"body":null}}');
		expect(eventBody(event)).toBe("");
	});

	it("finds no description in an event without a pull request", () => {
		const event = JSON.parse('{"ref":"refs/heads/main"}');
		expect(eventBody(event)).toBeUndefined();
	});
});
