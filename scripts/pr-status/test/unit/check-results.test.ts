import { describe, expect, it } from "vitest";
import { checkStatuses } from "../../src/check-results.ts";

describe("checkStatuses", () => {
	it("posts one status per check, named without :check", () => {
		const summary = {
			tasks: {
				".#lint": { status: "passed", duration: 251.2 },
				".#format:check": { status: "failure", duration: 30 },
				".#test:e2e": { status: "skipped" },
			},
		};
		expect(checkStatuses(summary)).toEqual([
			{ context: "lint", passed: true, description: "Passed in 0.3 s" },
			{ context: "format", passed: false, description: "Failed" },
			{
				context: "test:e2e",
				passed: false,
				description: "Skipped: a check it depends on failed",
			},
		]);
	});

	it("leaves out the tasks that post statuses themselves", () => {
		const summary = {
			tasks: { ".#status:pr-template": { status: "passed", duration: 1 } },
		};
		expect(checkStatuses(summary)).toEqual([]);
	});

	it("returns nothing for a summary without tasks", () => {
		expect(checkStatuses({})).toEqual([]);
		expect(checkStatuses(null)).toEqual([]);
	});
});
