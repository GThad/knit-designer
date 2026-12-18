import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "pr-template-check",
		include: ["test/unit/**/*.test.ts"],
		coverage: {
			provider: "v8",
			include: ["src/**"],
			reporter: ["text"],
		},
	},
});
