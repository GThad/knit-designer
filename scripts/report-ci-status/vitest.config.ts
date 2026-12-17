import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "report-ci-status",
		include: ["test/unit/**/*.test.ts"],
	},
});
