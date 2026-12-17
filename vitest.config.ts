import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		projects: [
			"pattern-core",
			"knit-designer-desktop",
			"scripts/pr-template",
			"scripts/clean",
			"scripts/report-ci-status",
		],
	},
});
