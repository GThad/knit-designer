import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "pr-status",
		include: ["test/unit/**/*.test.ts"],
	},
});
