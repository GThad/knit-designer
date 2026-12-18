import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "rule-exceptions",
		include: ["test/unit/**/*.test.ts"],
		coverage: {
			provider: "v8",
			include: ["src/**"],
			reporter: ["text"],
		},
	},
});
