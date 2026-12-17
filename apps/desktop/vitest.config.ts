import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "desktop",
		include: ["test/unit/**/*.test.ts"],
	},
});
