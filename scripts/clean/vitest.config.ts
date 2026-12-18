import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "clean",
		include: ["test/unit/**/*.test.ts"],
		coverage: {
			provider: "v8",
			include: ["src/**"],
			reporter: ["text"],
		},
	},
});
