import { describe, expect, it } from "vitest";
import {
	commitStatuses,
	isRunOf,
	scriptedTasks,
} from "../../src/run-report.ts";

describe("scriptedTasks", () => {
	it("keeps only the tasks whose project has the script", () => {
		const dryRun = {
			tasks: [
				{ project: ".", script: "lint", missingScript: false, dependsOn: [] },
				{ project: ".", script: "build", missingScript: true, dependsOn: [] },
				{
					project: "pattern-core",
					script: "lint",
					missingScript: false,
					dependsOn: [],
				},
			],
		};
		expect(scriptedTasks(dryRun)).toEqual(
			new Set([".#lint", "pattern-core#lint"]),
		);
	});

	it("returns nothing for output without tasks", () => {
		expect(scriptedTasks({})).toEqual(new Set());
		expect(scriptedTasks(null)).toEqual(new Set());
	});
});

describe("isRunOf", () => {
	const summary = { pipeline: "pre-merge", revision: "abc" };

	it("matches the pipeline and the commit", () => {
		expect(isRunOf(summary, "pre-merge", "abc")).toBe(true);
		expect(isRunOf(summary, "pre-push", "abc")).toBe(false);
		expect(isRunOf(summary, "pre-merge", "def")).toBe(false);
		expect(isRunOf(null, "pre-merge", "abc")).toBe(false);
	});
});

describe("commitStatuses", () => {
	const summary = {
		tasks: {
			"pattern-core#lint": { status: "passed", duration: 203.3 },
			".#lint": { status: "passed", duration: 1.6 },
			"knit-designer-desktop#build": {
				status: "failure",
				duration: 34.5,
				message: "command failed with exit code 2",
			},
			"knit-designer-desktop#test:e2e": { status: "skipped" },
			"pattern-core#build": { status: "skipped" },
		},
	};
	const scripted = new Set([
		"pattern-core#lint",
		".#lint",
		"knit-designer-desktop#build",
		"knit-designer-desktop#test:e2e",
	]);

	it("posts one status per task with a script, named by project and script", () => {
		expect(commitStatuses(summary, scripted)).toEqual([
			{
				context: "knit-designer-desktop / build",
				state: "failure",
				description: "Failed",
			},
			{
				context: "knit-designer-desktop / test:e2e",
				state: "error",
				description: "Skipped: a check it depends on failed",
			},
			{
				context: "pattern-core / lint",
				state: "success",
				description: "Passed in 0.2 s",
			},
			{
				context: "root / lint",
				state: "success",
				description: "Passed in 0.0 s",
			},
		]);
	});

	it("returns nothing for a summary without tasks", () => {
		expect(commitStatuses({}, scripted)).toEqual([]);
		expect(commitStatuses(null, scripted)).toEqual([]);
	});
});
