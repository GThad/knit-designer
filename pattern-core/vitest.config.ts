import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "pattern-core",
		include: ["test/unit/**/*.test.ts"],
	},
});
