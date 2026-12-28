import { defineConfig } from "vitest/config";

// No coverage: the tests run the rules inside Biome, which Vitest can't
// measure, so a report would always read 0%.
export default defineConfig({
	test: {
		name: "biome-plugins",
		include: ["test/unit/**/*.test.ts"],
	},
});
