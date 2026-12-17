import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "local-ci",
		include: ["test/unit/**/*.test.ts"],
	},
});
