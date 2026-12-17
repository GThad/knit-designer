import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		name: "knit-designer-desktop",
		include: ["test/unit/**/*.test.ts"],
	},
});
