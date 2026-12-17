import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "commit-status",
		include: ["test/unit/**/*.test.ts"],
	},
});
