import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "pattern-core",
		include: ["test/unit/**/*.test.ts"],
		setupFiles: ["test/unit/setup.ts"],
		coverage: {
			provider: "v8",
			include: ["src/**"],
			reporter: ["text"],
		},
	},
});
