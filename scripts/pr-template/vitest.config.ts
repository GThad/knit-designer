import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "pr-template",
		include: ["test/unit/**/*.test.ts"],
	},
});
