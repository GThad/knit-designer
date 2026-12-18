import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		projects: [
			"pattern-core",
			"knit-designer-desktop",
			"scripts/pr-template-check",
			"scripts/clean",
			"scripts/rule-exceptions",
		],
	},
});
